import sql from '../client.js';

export async function getReferralCode(userId) {
  const [row] = await sql`SELECT code FROM referral_codes WHERE user_id = ${userId} LIMIT 1`;
  return row?.code ?? null;
}

export async function insertReferralCode(userId, code) {
  const [row] = await sql`
    INSERT INTO referral_codes (user_id, code)
    VALUES (${userId}, ${code})
    ON CONFLICT (user_id) DO NOTHING
    RETURNING code
  `;
  return row?.code ?? null;
}

export async function getReferralStats(userId) {
  const [row] = await sql`SELECT get_referral_stats(${userId}::uuid) AS data`;
  return row?.data ?? null;
}

export async function registerReferral(referredId, referralCode) {
  const [row] = await sql`SELECT register_referral(${referredId}::uuid, ${referralCode}::varchar) AS ok`;
  return row?.ok ?? false;
}

export async function completeReferralReward(referredId) {
  const [row] = await sql`SELECT complete_referral_reward(${referredId}::uuid) AS data`;
  return row?.data ?? null;
}

export async function listReferralsByReferrer(userId, limit = 50) {
  return await sql`
    SELECT id, status, reward_type, reward_amount, created_at, completed_at
    FROM referrals
    WHERE referrer_id = ${userId}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
}
