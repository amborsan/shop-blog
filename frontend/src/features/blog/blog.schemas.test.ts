import { describe, expect, it } from "vitest";

import { postDetailResponseSchema, postListResponseSchema } from "./blog.schemas";

const post = {
  id: 4,
  title: "Choosing a mechanical keyboard",
  slug: "choosing-a-mechanical-keyboard",
  excerpt: "A practical guide.",
  body: "Start by choosing a switch type.",
  image: "http://localhost:3000/uploads/posts/keyboard.jpg",
  date: "2025-04-26T14:19:00.000Z",
  modified: "2026-06-28T21:30:15.000Z",
  views: 12,
  categories: [{ id: 1, name: "Guides", slug: "guides" }],
};

describe("blog API schemas", () => {
  it("parses a paginated post list", () => {
    const response = { data: [{ ...post, body: "", categories: [] }], pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } };
    expect(postListResponseSchema.parse(response)).toEqual(response);
  });

  it("parses article details with categories", () => {
    expect(postDetailResponseSchema.parse({ data: post })).toEqual({ data: post });
  });

  it("rejects invalid publication dates", () => {
    expect(() => postDetailResponseSchema.parse({ data: { ...post, date: "yesterday" } })).toThrow();
  });
});
