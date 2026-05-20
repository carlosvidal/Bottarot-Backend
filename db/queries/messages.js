import sql from '../client.js';

export async function getChatHistory(chatId) {
  return await sql`SELECT * FROM get_chat_history(${chatId}::uuid)`;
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
