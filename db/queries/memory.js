import sql from '../client.js';

export async function saveMemoryEntry({ userId, category, key, value, confidence = 1.0, layer = 'emotional', sourceChatId = null, ttlDays = null }) {
  const [row] = await sql`
    SELECT save_memory_entry(
      ${userId}::uuid, ${category}, ${key}, ${value},
      ${confidence}, ${layer}, ${sourceChatId}, ${ttlDays}
    ) AS id
  `;
  return row?.id ?? null;
}

export async function getUserMemoryContext(userId) {
  const [row] = await sql`SELECT get_user_memory_context(${userId}::uuid) AS context`;
  return row?.context ?? null;
}
