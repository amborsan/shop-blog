export function createAuthRepository({ pool }) {
  return {
    async insertUser({
      firstName,
      lastName,
      username,
      email,
      passwordHash,
    }) {
      const [result] = await pool.query(
        `INSERT INTO users
           (first_name, last_name, user_name, user_email, user_password,
            user_state, user_group_id, user_joined, user_updated)
         VALUES (?, ?, ?, ?, ?, 1, 5, NOW(), NOW())`,
        [firstName, lastName, username, email, passwordHash],
      );

      return Number(result.insertId);
    },

    async findByLogin(login) {
      const [rows] = await pool.query(
        `SELECT
           u.user_id AS id,
           u.user_name AS username,
           u.user_email AS email,
           u.first_name AS firstName,
           u.last_name AS lastName,
           u.user_group_id AS groupId,
           ug.user_group_name AS groupName,
           u.user_password AS passwordHash,
           u.user_state AS state
         FROM users AS u
         INNER JOIN user_groups AS ug ON ug.user_group_id = u.user_group_id
         WHERE u.user_name = ? OR u.user_email = ?
         LIMIT 1`,
        [login, login],
      );

      return rows[0] ?? null;
    },

    async updateLastLogin(userId) {
      await pool.query(
        "UPDATE users SET last_login = NOW(), user_updated = NOW() WHERE user_id = ?",
        [userId],
      );
    },
  };
}
