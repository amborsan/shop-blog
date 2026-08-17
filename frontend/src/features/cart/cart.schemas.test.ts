import { describe, expect, it } from "vitest";

import { cartResponseSchema, cartSchema } from "./cart.schemas";

const cart = {
  id: 7,
  items: [
    {
      id: 11,
      productId: 42,
      name: "Mechanical keyboard",
      image: "keyboard.jpg",
      quantity: 2,
      stock: 8,
      unitPrice: 79.99,
      subtotal: 159.98,
    },
    {
      id: 12,
      productId: 9,
      name: "Desk mat",
      image: "",
      quantity: 1,
      stock: 5,
      unitPrice: 15.25,
      subtotal: 15.25,
    },
  ],
  summary: { itemCount: 2, quantity: 3, subtotal: 175.23 },
};

describe("cartSchema", () => {
  it("parses a two-line cart with cent-precision money values", () => {
    expect(cartSchema.parse(cart)).toEqual(cart);
  });

  it("rejects monetary values with fractions smaller than a cent", () => {
    expect(() => cartSchema.parse({
      ...cart,
      items: [{ ...cart.items[0], unitPrice: 79.999 }],
    })).toThrow();
  });

  it("rejects undeclared response fields at every response boundary", () => {
    expect(() => cartResponseSchema.parse({ data: cart, debug: true })).toThrow();
    expect(() => cartSchema.parse({ ...cart, ownerId: 3 })).toThrow();
  });
});
