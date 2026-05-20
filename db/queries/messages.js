import sql from '../client.js';

export async function getChatHistory(chatId) {
  return await sql`SELECT * FROM get_chat_history(${chatId}::uuid)`;
}

export async function saveMessage({ chatId, userId, role, content, cards = null }) {
  await sql`
    SELECT save_message(
      ${chatId}::uuid, ${userId}::uuid, ${role}, ${content},
      ${cards ? sql.json(cards) : null}
    )
  `;
}

export async function getMessage(messageId, chatId) {
  const [row] = await sql`
    SELECT id, content, user_id, chat_id
    FROM messages
    WHERE id = ${messageId} AND chat_id = ${chatId}
    LIMIT 1
  `;
  return row ?? null;
}
