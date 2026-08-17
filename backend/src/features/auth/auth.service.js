import bcrypt from "bcrypt";
import { AppError } from "../../http/errors.js";
import { ensureCsrfToken } from "../../middleware/csrf.js";

const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
const DUMMY_PASSWORD_HASH =
  "$2b$12$bIftsnf8A.ZvaNQO46iRuOTux3gNc8.a5Rur5Kla7qoItIc27TIfy";

function invalidCredentials() {
  return new AppError({
    status: 401,
    code: "INVALID_CREDENTIALS",
    message: "Invalid credentials",
  });
}

function isDuplicateEntry(error) {
  return error?.code === "ER_DUP_ENTRY" || error?.errno === 1062;
}

function normalizeLogin(login) {
  return login.includes("@") ? login.toLowerCase() : login;
}

export function publicUser(row) {
  if (!row) return null;

  const firstName = typeof row.firstName === "string" ? row.firstName.trim() : "";
  const lastName = typeof row.lastName === "string" ? row.lastName.trim() : "";

  return {
    id: Number(row.id),
    username: row.username,
    email: row.email,
    firstName,
    lastName,
    groupId: Number(row.groupId),
    groupName: row.groupName,
  };
}

export function sessionPayload(req, user) {
  const safeUser = publicUser(user);

  return {
    data: {
      authenticated: safeUser !== null,
      user: safeUser,
      csrfToken: ensureCsrfToken(req),
    },
  };
}

export function createAuthService({
  authRepository,
  userRepository,
  passwords = bcrypt,
}) {
  return {
    async register(input) {
      let userId;
      try {
        const passwordHash = await passwords.hash(input.password, 12);
        userId = await authRepository.insertUser({
          firstName: input.firstName,
          lastName: input.lastName,
          username: input.username,
          email: input.email,
          passwordHash,
        });
      } catch (error) {
        if (isDuplicateEntry(error)) {
          throw new AppError({
            status: 409,
            code: "ACCOUNT_EXISTS",
            message: "Username or email already exists",
          });
        }
        throw error;
      }

      const user = await userRepository.findActiveById(userId);
      if (!user) {
        throw new Error("Newly registered user could not be loaded");
      }
      return publicUser(user);
    },

    async authenticate(input) {
      const account = await authRepository.findByLogin(normalizeLogin(input.login));
      const accountIsEligible = Boolean(
        account &&
        Number(account.state) === 1 &&
        BCRYPT_HASH.test(account.passwordHash ?? ""),
      );
      const passwordHash = accountIsEligible
        ? account.passwordHash
        : DUMMY_PASSWORD_HASH;

      let matches = false;
      try {
        matches = await passwords.compare(input.password, passwordHash);
      } catch {
        throw invalidCredentials();
      }
      if (!accountIsEligible || !matches) {
        throw invalidCredentials();
      }

      await authRepository.updateLastLogin(account.id);
      const user = await userRepository.findActiveById(account.id);
      if (!user) {
        throw invalidCredentials();
      }
      return publicUser(user);
    },
  };
}
