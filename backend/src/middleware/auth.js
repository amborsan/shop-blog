function isAuthenticated(req) {
  return Number.isInteger(req.session?.auth?.userId) && req.session.auth.userId > 0;
}

function authorizationError(res, status, message, code) {
  return res.status(status).json({ message, code });
}

export function requireAuthenticated(req, res, next) {
  if (!isAuthenticated(req)) {
    return authorizationError(res, 401, "Authentication required", "UNAUTHENTICATED");
  }

  return next();
}

export function createUserRepository({ pool }) {
  return {
    async findActiveById(userId) {
      const [rows] = await pool.query(
        `SELECT
           u.user_id AS id,
           u.user_name AS username,
           u.user_email AS email,
           u.first_name AS firstName,
           u.last_name AS lastName,
           u.user_group_id AS groupId,
           ug.user_group_name AS groupName
         FROM users AS u
         INNER JOIN user_groups AS ug ON ug.user_group_id = u.user_group_id
         WHERE u.user_id = ? AND u.user_state = 1
         LIMIT 1`,
        [userId],
      );

      return rows[0] ?? null;
    },
  };
}

function createGroupGuard(userRepository, groupNames) {
  const allowedGroups = new Set(groupNames);

  return async (req, res, next) => {
    if (!isAuthenticated(req)) {
      return authorizationError(res, 401, "Authentication required", "UNAUTHENTICATED");
    }

    const user = await userRepository.findActiveById(req.session.auth.userId);
    if (!user || !allowedGroups.has(user.groupName)) {
      return authorizationError(res, 403, "Forbidden", "FORBIDDEN");
    }

    req.currentUser = user;
    return next();
  };
}

export function createAuthorizationMiddleware({ userRepository }) {
  return {
    requireGroups: (...groupNames) => createGroupGuard(userRepository, groupNames),
  };
}

export function requireGroups(...groupNames) {
  return (req, res, next) => {
    const userRepository = req.app.locals.userRepository;
    if (!userRepository) {
      return next(new Error("A user repository is required for group authorization"));
    }

    return createGroupGuard(userRepository, groupNames)(req, res, next);
  };
}
