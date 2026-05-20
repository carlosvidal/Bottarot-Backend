import sql from '../client.js';

export async function insertPaymentTransaction({ userId, paypalOrderId, amount, status, planId, transactionData }) {
  await sql`
    INSERT INTO payment_transactions (user_id, paypal_order_id, amount, status, plan_id, transaction_data)
    VALUES (${userId}, ${paypalOrderId}, ${amount}, ${status}, ${planId}, ${sql.json(transactionData)})
  `;
}

export async function findPendingTransaction(orderId, userId) {
  const [row] = await sql`
    SELECT * FROM payment_transactions
    WHERE paypal_order_id = ${orderId} AND user_id = ${userId} AND status = 'pending'
    LIMIT 1
  `;
  return row ?? null;
}

export async function markTransactionCompleted(transactionId, captureId, captureData) {
  await sql`
    UPDATE payment_transactions
    SET status = 'completed',
        paypal_capture_id = ${captureId},
        completed_at = NOW(),
        transaction_data = ${sql.json(captureData)}
    WHERE id = ${transactionId}
  `;
}

export async function upsertSubscription({ userId, planId, startsAt, endsAt, transactionId }) {
  return await sql`
    INSERT INTO user_subscriptions (user_id, plan_id, status, subscription_start_date, subscription_end_date, payment_transaction_id)
    VALUES (${userId}, ${planId}, 'active', ${startsAt}, ${endsAt}, ${transactionId})
    ON CONFLICT (user_id) DO UPDATE SET
      plan_id = EXCLUDED.plan_id,
      status = 'active',
      subscription_start_date = EXCLUDED.subscription_start_date,
      subscription_end_date = EXCLUDED.subscription_end_date,
      payment_transaction_id = EXCLUDED.payment_transaction_id,
      updated_at = NOW()
    RETURNING *
  `;
}

export async function listRecentPayments(limit = 100) {
  return await sql`
    SELECT * FROM payment_transactions
    ORDER BY created_at DESC
    LIMIT ${limit}
  `;
}

export async function deletePendingTransactions() {
  return await sql`DELETE FROM payment_transactions WHERE status = 'pending' RETURNING id`;
}
