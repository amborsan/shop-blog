import { RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CatalogResourceCard } from "./CatalogResourceCard";

function renderCard(filter: "category" | "brand") {
  const root = createRootRoute();
  const index = createRoute({ getParentRoute: () => root, path: "/", component: () => <CatalogResourceCard name="Apple" slug="apple" description="Technology brand" image="" productCount={18} filter={filter} /> });
  const shop = createRoute({ getParentRoute: () => root, path: "/shop", component: () => null });
  const router = createRouter({ routeTree: root.addChildren([index, shop]), history: createMemoryHistory({ initialEntries: ["/"] }) });
  render(<RouterProvider router={router} />);
}

describe("CatalogResourceCard", () => {
  it("links a brand to the brand-filtered shop URL", async () => {
    renderCard("brand");
    const link = await screen.findByRole("link", { name: "Browse Apple" });
    const destination = new URL(link.getAttribute("href") ?? "", "http://localhost");
    expect(destination.pathname).toBe("/shop");
    expect(Object.fromEntries(destination.searchParams)).toEqual({ page: "1", limit: "12", brand: "apple" });
    expect(screen.getByText("18 products")).toBeInTheDocument();
  });
});
