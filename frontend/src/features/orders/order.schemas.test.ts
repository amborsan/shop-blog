import { describe, expect, it } from "vitest";

import { orderDetailResponseSchema, orderIdSchema, orderListResponseSchema } from "./order.schemas";

const summary = {
  id: 10,
  total: 49.98,
  paymentMethod: "cash_on_delivery" as const,
  orderStatus: "pending",
  shippingStatus: "pending",
  createdAt: "2026-08-17T08:00:00.000Z",
  itemCount: 1,
};

describe("order schemas", () => {
  it("parses list and owned-detail contracts", () => {
    expect(orderListResponseSchema.parse({ data: [summary] }).data).toEqual([summary]);
    expect(orderDetailResponseSchema.parse({
      data: {
        ...summary,
        shippingName: "Ada Lovelace",
        shippingAddress: "12 Analytical Engine Way",
        shippingCity: "London",
        shippingCountry: "United Kingdom",
        shippingZipcode: "SW1A 1AA",
        notes: null,
        items: [{ id: 5, productId: 3, name: "Keyboard", image: "keyboard.jpg", quantity: 2, unitPrice: 19.99, subtotal: 39.98 }],
      },
    }).data.items).toHaveLength(1);
  });

  it("accepts legacy stored payment methods on order reads", () => {
    expect(orderListResponseSchema.parse({
      data: [{ ...summary, paymentMethod: "simulated_cc" }],
    }).data[0].paymentMethod).toBe("simulated_cc");
    expect(() => orderListResponseSchema.parse({
      data: [{ ...summary, paymentMethod: "" }],
    })).toThrow();
  });

  it("accepts a retained line item after its product is deleted", () => {
    const detail = {
      ...summary,
      shippingName: "Ada Lovelace",
      shippingAddress: "12 Analytical Engine Way",
      shippingCity: "London",
      shippingCountry: "United Kingdom",
      shippingZipcode: "SW1A 1AA",
      notes: null,
      items: [{ id: 5, productId: null, name: "Keyboard", image: "", quantity: 2, unitPrice: 19.99, subtotal: 39.98 }],
    };
    expect(orderDetailResponseSchema.parse({ data: detail }).data.items[0].productId).toBeNull();
  });

  it("rejects undeclared and cross-contract fields", () => {
    expect(() => orderListResponseSchema.parse({ data: [{ ...summary, shippingName: "Ada" }] })).toThrow();
    expect(() => orderDetailResponseSchema.parse({ data: summary })).toThrow();
  });

  it("accepts only positive integer order IDs", () => {
    expect(orderIdSchema.parse("10")).toBe(10);
    for (const value of ["0", "-1", "1.5", "not-an-id"]) {
      expect(() => orderIdSchema.parse(value)).toThrow();
    }
  });
});
