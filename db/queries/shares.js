import sql from '../client.js';

export async function getExistingShare(chatId) {
  return await sql`SELECT * FROM get_existing_share(${chatId}::uuid)`;
}

export async function createShare({ shareId, chatId, userId, title, question, cards, interpretationSummary, previewImageUrl = null }) {
  const [row] = await sql`
    SELECT create_share(
      ${shareId}::varchar, ${chatId}::uuid, ${userId}::uuid, ${title},
      ${question}, ${sql.json(cards)}, ${interpretationSummary}, ${previewImageUrl}
    ) AS data
  `;
  return row?.data ?? null;
}

export async function getSharedReading(shareId) {
  const [row] = await sql`SELECT get_shared_reading(${shareId}::varchar) AS data`;
  return row?.data ?? null;
}

export async function updateSharePreviewUrl(shareId, url) {
  await sql`UPDATE shared_chats SET preview_image_url = ${url} WHERE share_id = ${shareId}`;
}
