#!/usr/bin/env node
/**
 * Bottarot data migration: Supabase → self-hosted Postgres.
 *
 * Reads every public.* table plus auth.users/auth.identities from Supabase
 * (via REST and Auth Admin API, no direct DB access required) and re-inserts
 * the rows into the self-hosted database, preserving uuids so existing FKs
 * remain valid.
 *
 * Env required:
 *   SUPABASE_URL              — https://<project>.supabase.co
 *   SUPABASE_SERVICE_KEY      — service-role key
 *   DATABASE_URL              — postgres://bottarot:...@127.0.0.1:5432/bottarot
 *
 * Usage:
 *   node scripts/migrate-from-supabase.mjs           # migrate everything
 *   node scripts/migrate-from-supabase.mjs --dry-run # report counts only
 *   node scripts/migrate-from-supabase.mjs --table=chats  # one table
 */

import postgres from 'postgres';
import 'dotenv/config';

const DRY_RUN = process.argv.includes('--dry-run');
const ONLY_TABLE = process.argv.find((a) => a.startsWith('--table='))?.split('=')[1];

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('SUPABASE_URL and SUPABASE_SERVICE_KEY must be set');
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL must be set');
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { max: 4 });

/** Fetch all rows from a Supabase REST table (auto-paginates). */
async function fetchAll(table) {
  const out = [];
  let from = 0;
  const pageSize = 1000;
  for (;;) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, {
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        Range: `${from}-${from + pageSize - 1}`,
        'Range-Unit': 'items',
      },
    });
    if (!res.ok) throw new Error(`Failed to fetch ${table}: ${res.status} ${await res.text()}`);
    const rows = await res.json();
    out.push(...rows);
    if (rows.length < pageSize) break;
    from += pageSize;
  }
  return out;
}

/** Fetch users from the Supabase Auth Admin API. */
async function fetchAuthUsers() {
  const out = [];
  let page = 1;
  for (;;) {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?per_page=1000&page=${page}`, {
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
    });
    if (!res.ok) throw new Error(`Failed to fetch auth users: ${res.status} ${await res.text()}`);
    const json = await res.json();
    const users = json.users ?? [];
    out.push(...users);
    if (users.length < 1000) break;
    page++;
  }
  return out;
}

async function migrateUsersAndAccounts() {
  console.log('→ Migrating auth.users → "user" + account...');
  const users = await fetchAuthUsers();
  console.log(`  Found ${users.length} users in Supabase Auth.`);
  if (DRY_RUN) return;

  for (const u of users) {
    const meta = u.user_metadata ?? {};
    const name = meta.name || meta.full_name || u.email?.split('@')[0] || 'Unknown';
    const emailVerified = !!u.email_confirmed_at;

    await sql`
      INSERT INTO "user" (id, email, name, "emailVerified", image, "createdAt", "updatedAt")
      VALUES (
        ${u.id}::uuid, ${u.email}, ${name}, ${emailVerified},
        ${meta.avatar_url || meta.picture || null},
        ${u.created_at}, ${u.updated_at || u.created_at}
      )
      ON CONFLICT (id) DO NOTHING
    `;

    for (const ident of u.identities ?? []) {
      await sql`
        INSERT INTO account (
          "accountId", "providerId", "userId",
          "createdAt", "updatedAt"
        ) VALUES (
          ${String(ident.id ?? ident.provider_id ?? ident.user_id)},
          ${ident.provider},
          ${u.id}::uuid,
          ${ident.created_at || u.created_at},
          ${ident.updated_at || u.updated_at || u.created_at}
        )
        ON CONFLICT ("providerId", "accountId") DO NOTHING
      `;
    }
  }
  console.log(`  ✓ Migrated ${users.length} users (and their OAuth identities).`);
}

/**
 * Migrate one table directly: read rows from Supabase REST, INSERT into self-hosted.
 * Columns are auto-discovered from the first row.
 */
async function migrateTable(supabaseTable, destTable = supabaseTable, opts = {}) {
  console.log(`→ Migrating ${supabaseTable} → ${destTable}...`);
  const rows = await fetchAll(supabaseTable);
  console.log(`  Found ${rows.length} rows.`);
  if (DRY_RUN || rows.length === 0) return;

  const cols = Object.keys(rows[0]);
  const conflictCol = opts.conflictCol;
  for (const row of rows) {
    const values = cols.map((c) => row[c]);
    const colList = cols.map((c) => `"${c}"`).join(', ');
    const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
    const conflict = conflictCol ? `ON CONFLICT (${conflictCol}) DO NOTHING` : '';
    await sql.unsafe(
      `INSERT INTO ${destTable} (${colList}) VALUES (${placeholders}) ${conflict}`,
      values,
    );
  }
  console.log(`  ✓ Inserted ${rows.length} rows into ${destTable}.`);
}

async function reseedSubscriptionPlansSequence() {
  // subscription_plans.id is an IDENTITY column; ensure the sequence keeps
  // moving forward past any imported IDs.
  await sql`
    SELECT setval(
      pg_get_serial_sequence('subscription_plans', 'id'),
      GREATEST(COALESCE((SELECT MAX(id) FROM subscription_plans), 0) + 1, 100),
      false
    )
  `;
}

async function reseedMessagesSequence() {
  await sql`
    SELECT setval(
      pg_get_serial_sequence('messages', 'id'),
      GREATEST(COALESCE((SELECT MAX(id) FROM messages), 0) + 1, 1),
      false
    )
  `;
}

async function main() {
  const tables = [
    // Order matters for FK satisfaction:
    { name: '__auth__', run: migrateUsersAndAccounts },
    { name: 'profiles' },
    { name: 'subscription_plans', conflictCol: 'id' },
    { name: 'user_subscriptions' },
    { name: 'payment_transactions' },
    { name: 'user_reading_stats' },
    { name: 'user_questions' },
    { name: 'user_promotional_offers' },
    { name: 'user_memory' },
    { name: 'chats' },
    { name: 'messages' },
    { name: 'shared_chats' },
    { name: 'referral_codes' },
    { name: 'referrals' },
    { name: 'automation_trends' },
    { name: 'automation_runs' },
    { name: 'automation_posts' },
    // automation_config is seeded by bootstrap.sql; skip here (jsonb cast issues).
  ];

  for (const t of tables) {
    if (ONLY_TABLE && t.name !== ONLY_TABLE) continue;
    try {
      if (t.run) await t.run();
      else await migrateTable(t.name, t.name, { conflictCol: t.conflictCol });
    } catch (err) {
      console.error(`  ✗ ${t.name} failed:`, err.message);
      if (!ONLY_TABLE) throw err;
    }
  }

  if (!ONLY_TABLE || ONLY_TABLE === 'subscription_plans') await reseedSubscriptionPlansSequence();
  if (!ONLY_TABLE || ONLY_TABLE === 'messages') await reseedMessagesSequence();

  console.log('\nDone.');
  await sql.end();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
