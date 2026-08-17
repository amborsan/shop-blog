import assert from "node:assert/strict";
import test from "node:test";
import bcrypt from "bcrypt";
import { loginInput, registerInput } from "../src/features/auth/auth.schemas.js";
import {
  createAuthService,
  publicUser,
} from "../src/features/auth/auth.service.js";

const safeUser = {
  id: 7,
  username: "student",
  email: "student@example.com",
  firstName: "Ada",
  lastName: "Lovelace",
  groupId: 5,
  groupName: "CUSTOMER",
};

test("registration normalizes names and email and accepts password boundaries", () => {
  const eightCharacters = registerInput.parse({
    firstName: "  Ada  ",
    lastName: "  Lovelace ",
    username: "  student  ",
    email: "  STUDENT@EXAMPLE.COM  ",
    password: "12345678",
  });
  const seventyTwoCharacters = registerInput.parse({
    ...eightCharacters,
    password: "x".repeat(72),
  });

  assert.equal(eightCharacters.firstName, "Ada");
  assert.equal(eightCharacters.lastName, "Lovelace");
  assert.equal(eightCharacters.username, "student");
  assert.equal(eightCharacters.email, "student@example.com");
  assert.equal(seventyTwoCharacters.password.length, 72);
});

test("registration rejects missing names and passwords outside 8 to 72 characters", () => {
  const base = {
    firstName: "Ada",
    lastName: "Lovelace",
    username: "student",
    email: "student@example.com",
    password: "password",
  };

  assert.equal(registerInput.safeParse({ ...base, firstName: " " }).success, false);
  assert.equal(registerInput.safeParse({ ...base, lastName: undefined }).success, false);
  assert.equal(registerInput.safeParse({ ...base, password: "1234567" }).success, false);
  assert.equal(
    registerInput.safeParse({ ...base, password: "x".repeat(73) }).success,
    false,
  );
});

test("login requires the shared 8-character password minimum", () => {
  assert.equal(
    loginInput.safeParse({ login: "student", password: "1234567" }).success,
    false,
  );
  assert.equal(
    loginInput.safeParse({ login: "student", password: "12345678" }).success,
    true,
  );
});

test("login accepts an email or username and normalizes email lookup", async () => {
  const lookups = [];
  const passwordHash = await bcrypt.hash("password", 4);
  const authRepository = {
    async findByLogin(login) {
      lookups.push(login);
      return { ...safeUser, passwordHash, state: 1 };
    },
    async updateLastLogin() {},
  };
  const userRepository = { async findActiveById() { return safeUser; } };
  const service = createAuthService({ authRepository, userRepository });

  await service.authenticate(loginInput.parse({
    login: " STUDENT@EXAMPLE.COM ",
    password: "password",
  }));
  await service.authenticate(loginInput.parse({
    login: " student ",
    password: "password",
  }));

  assert.deepEqual(lookups, ["student@example.com", "student"]);
});

test("login returns the same invalid-credentials error for every credential failure", async () => {
  const wrongPasswordHash = await bcrypt.hash("different-password", 4);
  const cases = [
    null,
    { ...safeUser, passwordHash: wrongPasswordHash, state: 0 },
    { ...safeUser, passwordHash: "legacy-cleartext", state: 1 },
    { ...safeUser, passwordHash: wrongPasswordHash, state: 1 },
  ];

  for (const account of cases) {
    const authRepository = {
      async findByLogin() { return account; },
      async updateLastLogin() {
        assert.fail("failed authentication must not update last_login");
      },
    };
    const service = createAuthService({
      authRepository,
      userRepository: { async findActiveById() { return safeUser; } },
    });

    await assert.rejects(
      () => service.authenticate({ login: "student", password: "password" }),
      {
        status: 401,
        code: "INVALID_CREDENTIALS",
        message: "Invalid credentials",
      },
    );
  }
});

test("login performs one cost-12 password comparison for hidden account failures", async () => {
  const cases = [
    null,
    { ...safeUser, passwordHash: "$2b$12$" + "a".repeat(53), state: 0 },
    { ...safeUser, passwordHash: "legacy-cleartext", state: 1 },
  ];

  for (const account of cases) {
    const comparedHashes = [];
    const service = createAuthService({
      authRepository: {
        async findByLogin() { return account; },
        async updateLastLogin() {
          assert.fail("hidden account failures must not update last_login");
        },
      },
      userRepository: { async findActiveById() { return safeUser; } },
      passwords: {
        async compare(_password, hash) {
          comparedHashes.push(hash);
          return false;
        },
      },
    });

    await assert.rejects(
      () => service.authenticate({ login: "student", password: "password" }),
      { code: "INVALID_CREDENTIALS" },
    );
    assert.equal(comparedHashes.length, 1);
    assert.match(comparedHashes[0], /^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/);
  }
});

test("registration hashes at bcrypt cost 12 and returns only the shared safe user shape", async () => {
  let inserted;
  const authRepository = {
    async insertUser(input) {
      inserted = input;
      return safeUser.id;
    },
  };
  const userRepository = {
    async findActiveById(userId) {
      assert.equal(userId, safeUser.id);
      return { ...safeUser, passwordHash: "must-not-leak", state: 1 };
    },
  };
  const service = createAuthService({ authRepository, userRepository });

  const result = await service.register({
    firstName: "Ada",
    lastName: "Lovelace",
    username: "student",
    email: "student@example.com",
    password: "password",
  });

  assert.equal(await bcrypt.compare("password", inserted.passwordHash), true);
  assert.equal(bcrypt.getRounds(inserted.passwordHash), 12);
  assert.deepEqual(result, safeUser);
  assert.deepEqual(publicUser({ ...safeUser }), safeUser);
  assert.deepEqual(publicUser({
    ...safeUser,
    firstName: null,
    lastName: "   ",
  }), {
    ...safeUser,
    firstName: "",
    lastName: "",
  });
  assert.equal("passwordHash" in result, false);
});

test("duplicate registration becomes a stable conflict", async () => {
  const duplicate = Object.assign(new Error("duplicate"), { code: "ER_DUP_ENTRY" });
  const service = createAuthService({
    authRepository: { async insertUser() { throw duplicate; } },
    userRepository: { async findActiveById() { return safeUser; } },
    passwords: { async hash() { return "unused"; } },
  });

  await assert.rejects(
    () => service.register({
      firstName: "Ada",
      lastName: "Lovelace",
      username: "student",
      email: "student@example.com",
      password: "password",
    }),
    { status: 409, code: "ACCOUNT_EXISTS" },
  );
});
