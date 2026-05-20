import sql from '../client.js';

export async function getProfileByUserId(userId) {
  const [row] = await sql`SELECT * FROM profiles WHERE id = ${userId} LIMIT 1`;
  return row ?? null;
}

export async function insertProfile({ userId, email, name, gender, dateOfBirth, timezone, language }) {
  const [row] = await sql`
    INSERT INTO profiles (id, email, name, gender, date_of_birth, timezone, language)
    VALUES (${userId}, ${email}, ${name}, ${gender}, ${dateOfBirth}, ${timezone}, ${language})
    RETURNING *
  `;
  return row;
}

export async function updateProfile(userId, fields) {
  const [row] = await sql`
    UPDATE profiles
    SET name = COALESCE(${fields.name ?? null}, name),
        gender = COALESCE(${fields.gender ?? null}, gender),
        date_of_birth = COALESCE(${fields.dateOfBirth ?? null}, date_of_birth),
        timezone = COALESCE(${fields.timezone ?? null}, timezone),
        language = COALESCE(${fields.language ?? null}, language)
    WHERE id = ${userId}
    RETURNING *
  `;
  return row;
}
