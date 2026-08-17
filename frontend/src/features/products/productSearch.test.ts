import { describe, expect, it } from "vitest";

import { productSearchSchema } from "./product.schemas";

describe("productSearchSchema", () => {
  it("normalizes blank filters and defaults invalid pagination", () => {
    expect(
      productSearchSchema.parse({
        search: "   ",
        category: "  laptops  ",
        page: "not-a-page",
        limit: "100",
      }),
    ).toEqual({
      search: undefined,
      category: "laptops",
      page: 1,
      limit: 12,
    });
  });

  it("accepts positive page and limit values from the URL", () => {
    expect(productSearchSchema.parse({ page: "3", limit: "24" })).toEqual({
      page: 3,
      limit: 24,
    });
  });
});
