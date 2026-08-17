import { describe, expect, it } from "vitest";

import { sessionResponseSchema } from "./auth.schemas";

const guest = {
  data: {
    authenticated: false,
    user: null,
    csrfToken: "guest-token",
  },
};

const customer = {
  data: {
    authenticated: true,
    user: {
      id: 17,
      username: "ava.shop",
      email: "ava@example.com",
      firstName: "Ava",
      lastName: "Miller",
      groupId: 5,
      groupName: "CUSTOMER",
    },
    csrfToken: "customer-token",
  },
};

describe("sessionResponseSchema", () => {
  it("accepts the exact guest session contract", () => {
    expect(sessionResponseSchema.parse(guest).data).toEqual(guest.data);
  });

  it("accepts an authenticated customer with the safe user fields", () => {
    expect(sessionResponseSchema.parse(customer).data.user?.groupName).toBe("CUSTOMER");
  });

  it("accepts preserved legacy customers without profile names", () => {
    const legacy = {
      ...customer,
      data: {
        ...customer.data,
        user: { ...customer.data.user, firstName: "", lastName: "" },
      },
    };

    expect(sessionResponseSchema.parse(legacy).data.user?.username).toBe("ava.shop");
  });

  it("rejects password or hash fields in a user response", () => {
    const leakedPasswordFixture = {
      ...customer,
      data: {
        ...customer.data,
        user: {
          ...customer.data.user,
          passwordHash: "$2b$12$private",
        },
      },
    };

    expect(() => sessionResponseSchema.parse(leakedPasswordFixture)).toThrow();
  });

  it("rejects inconsistent authentication state", () => {
    expect(() => sessionResponseSchema.parse({ ...guest, data: { ...guest.data, user: customer.data.user } })).toThrow();
    expect(() => sessionResponseSchema.parse({ ...customer, data: { ...customer.data, user: null } })).toThrow();
  });
});
