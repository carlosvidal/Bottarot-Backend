import sql from '../client.js';

export async function getUserReadingPermissions(userId) {
  const [row] = await sql`SELECT get_user_reading_permissions(${userId}::uuid) AS data`;
  return row?.data ?? null;
}

export async function recordUserReading(userId, revealedFuture = false) {
  const [row] = await sql`SELECT record_user_reading(${userId}::uuid, ${revealedFuture}) AS data`;
  return row?.data ?? null;
}

export async function getUserSubscriptionInfo(userId) {
  const [row] = await sql`SELECT get_user_subscription_info(${userId}::uuid) AS data`;
  return row?.data ?? null;
}

export async function checkPromoEligibility(userId, offerType) {
  const [row] = await sql`SELECT check_promo_eligibility(${userId}::uuid, ${offerType}) AS data`;
  return row?.data ?? null;
}

export async function recordPromoPurchase(userId, offerType, cooldownDays = 14) {
  const [row] = await sql`SELECT record_promo_purchase(${userId}::uuid, ${offerType}, ${cooldownDays}) AS data`;
  return row?.data ?? null;
}
