import sql from '../client.js';

export async function listAllUsersWithDetails() {
  return await sql`
    SELECT
      u.id,
      u.email,
      u.name,
      u."createdAt"           AS created_at,
      p.language,
      us.subscription_end_date,
      (us.status = 'active' AND us.subscription_end_date > NOW())
                              AS is_premium,
      COALESCE(chat_counts.n, 0)
                              AS chat_count,
      (
        SELECT a."providerId" FROM account a WHERE a."userId" = u.id LIMIT 1
      )                       AS provider
    FROM "user" u
    LEFT JOIN profiles p             ON p.id = u.id
    LEFT JOIN user_subscriptions us  ON us.user_id = u.id
    LEFT JOIN (
      SELECT user_id, COUNT(*) AS n FROM chats GROUP BY user_id
    ) chat_counts                    ON chat_counts.user_id = u.id
    ORDER BY u."createdAt" DESC
  `;
}

export async function listAllSubscriptionsWithEmails() {
  return await sql`
    SELECT
      us.*,
      sp.name           AS plan_name,
      sp.price          AS plan_price,
      sp.duration_days  AS plan_duration_days,
      u.email           AS user_email
    FROM user_subscriptions us
    LEFT JOIN subscription_plans sp ON us.plan_id = sp.id
    LEFT JOIN "user" u              ON us.user_id = u.id
    ORDER BY us.created_at DESC
  `;
}

export async function listAllPaymentsWithEmails(limit = 100) {
  return await sql`
    SELECT pt.*, u.email AS user_email
    FROM payment_transactions pt
    LEFT JOIN "user" u ON pt.user_id = u.id
    ORDER BY pt.created_at DESC
    LIMIT ${limit}
  `;
}

export async function getDashboardStats() {
  const [stats] = await sql`
    SELECT
      (SELECT COUNT(*) FROM "user")                                                                AS total_users,
      (SELECT COUNT(*) FROM user_subscriptions
         WHERE status = 'active' AND subscription_end_date > NOW())                                AS active_subscriptions,
      (SELECT COALESCE(SUM(amount), 0) FROM payment_transactions WHERE status = 'completed')      AS total_revenue,
      (SELECT COUNT(*) FROM chats)                                                                 AS total_chats,
      (SELECT COUNT(*) FROM messages)                                                              AS total_messages
  `;
  return {
    totalUsers: Number(stats.total_users),
    activeSubscriptions: Number(stats.active_subscriptions),
    totalRevenue: Number(stats.total_revenue),
    totalChats: Number(stats.total_chats),
    totalMessages: Number(stats.total_messages),
  };
}

export async function findUserIdByFacebookAccount(facebookUserId) {
  const [row] = await sql`
    SELECT "userId" AS user_id
    FROM account
    WHERE "providerId" = 'facebook' AND "accountId" = ${facebookUserId}
    LIMIT 1
  `;
  return row?.user_id ?? null;
}

export async function deleteUserById(userId) {
  await sql`DELETE FROM "user" WHERE id = ${userId}`;
}
