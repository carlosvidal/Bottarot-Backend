import sql from '../client.js';

export async function getActivePlans() {
  return await sql`
    SELECT * FROM subscription_plans
    WHERE is_active = true
    ORDER BY display_order ASC
  `;
}

export async function getPlanById(planId) {
  const [row] = await sql`SELECT * FROM subscription_plans WHERE id = ${planId} LIMIT 1`;
  return row ?? null;
}
