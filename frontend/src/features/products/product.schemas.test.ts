import { describe, expect, it } from "vitest";

import {
  productListResponseSchema,
  productSchema,
} from "./product.schemas";

const product = {
  id: 111,
  name: "Mechanical keyboard",
  price: 79.99,
  regularPrice: 99.99,
  salePrice: 79.99,
  category: "Keyboards",
  categoryId: 2,
  brand: "Example",
  brandId: 3,
  image: "http://localhost:3000/uploads/products/keyboard.jpg",
  description: "A full product description.",
  excerpt: "Tactile and compact.",
  sku: "KEY-001",
  stock: 8,
  inStock: true,
};

describe("product API schemas", () => {
  it("parses a complete paginated product response", () => {
    const response = {
      data: [product],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    };

    expect(productListResponseSchema.parse(response)).toEqual(response);
  });

  it("rejects malformed prices and negative stock", () => {
    expect(() => productSchema.parse({ ...product, price: "79.99" })).toThrow();
    expect(() => productSchema.parse({ ...product, stock: -1 })).toThrow();
  });
});
