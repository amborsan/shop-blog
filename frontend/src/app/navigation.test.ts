import { describe, expect, it } from "vitest";

import { adminNavigation, publicNavigation } from "./navigation";
import type { NavigationItem } from "./navigation";

describe("application navigation", () => {
  it("keeps the public shop, blog, and cart destinations from the EJS app", () => {
    expect(publicNavigation.map((item) => item.to)).toEqual([
      "/",
      "/shop",
      "/brands",
      "/categories",
      "/blog",
      "/cart",
    ]);
  });

  it("limits admin navigation to management areas represented by extracted API routes", () => {
    expect(adminNavigation.map((section) => section.label)).toEqual([
      "Overview",
      "Shop",
      "Content",
      "People",
    ]);

    const items: NavigationItem[] = [];
    for (const section of adminNavigation) {
      items.push(...section.items);
    }

    expect(items).toEqual([
      { label: "Dashboard", to: "/admin" },
      { label: "Products", to: "/admin/products" },
      { label: "Categories", to: "/admin/categories" },
      { label: "Brands", to: "/admin/brands" },
      { label: "Orders", to: "/admin/orders" },
      { label: "Posts", to: "/admin/posts" },
      { label: "Post categories", to: "/admin/post-categories" },
      { label: "Users", to: "/admin/users" },
    ]);
  });
});
