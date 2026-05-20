import sql from '../client.js';

export async function getChatById(chatId) {
  const [row] = await sql`SELECT id, user_id, title FROM chats WHERE id = ${chatId} LIMIT 1`;
  return row ?? null;
}

export async function chatExists(chatId) {
  const [row] = await sql`SELECT id FROM chats WHERE id = ${chatId} LIMIT 1`;
  return !!row;
}

export async function reassignChatOwnership(chatId, newUserId) {
  await sql`UPDATE chats SET user_id = ${newUserId} WHERE id = ${chatId}`;
  await sql`UPDATE messages SET user_id = ${newUserId} WHERE chat_id = ${chatId}`;
}

export async function createChatWithMessages(chatId, userId, title, messages) {
  return await sql.begin(async (tx) => {
    await tx`INSERT INTO chats (id, user_id, title) VALUES (${chatId}, ${userId}, ${title})`;
    let saved = 0;
    for (const msg of messages) {
      try {
        await tx`
          INSERT INTO messages (chat_id, user_id, role, content, cards)
          VALUES (${chatId}, ${userId}, ${msg.role}, ${msg.content}, ${msg.cards ?? null})
        `;
        saved++;
      } catch (err) {
        console.error('[chats.createChatWithMessages] insert message failed:', err);
      }
    }
    return saved;
  });
}

export async function closeChat(chatId, userId) {
  const [row] = await sql`SELECT close_chat(${chatId}::uuid, ${userId}::uuid) AS ok`;
  return row?.ok ?? false;
}

export async function getChatOwnedBy(chatId, userId) {
  const [row] = await sql`
    SELECT id, title, user_id FROM chats
    WHERE id = ${chatId} AND user_id = ${userId}
    LIMIT 1
  `;
  return row ?? null;
}
