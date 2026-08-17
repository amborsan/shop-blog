import { describe, expect, it } from "vitest";

import { brandListSchema, categoryListSchema } from "./catalog.schemas";

describe("catalog metadata schemas", () => {
  it("parses normalized categories", () => {
    const response = {
      data: [{ id: 2, name: "Laptops", slug: "laptops", description: "Portable computers", image: "", productCount: 12 }],
    };

    expect(categoryListSchema.parse(response)).toEqual(response);
  });

  it("parses normalized brands with product counts", () => {
    const response = {
      data: [{ id: 3, name: "Apple", slug: "apple", description: "Apple technologies", image: "http://localhost:3000/uploads/apple.jpg", website: "https://apple.com", productCount: 18 }],
    };

    expect(brandListSchema.parse(response)).toEqual(response);
  });

  it("rejects negative product counts", () => {
    expect(() => brandListSchema.parse({ data: [{ id: 3, name: "Apple", slug: "apple", description: "", image: "", website: "", productCount: -1 }] })).toThrow();
  });
});
