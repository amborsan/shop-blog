import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Product } from "./product.schemas";
import { ProductCard } from "./ProductCard";

const product: Product = {
  id: 42,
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

function renderCard() {
  const rootRoute = createRootRoute();
  const pageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <ProductCard product={product} />,
  });
  const detailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/shop/$productId",
    component: () => null,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute, detailRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });

  render(<RouterProvider router={router} />);
}

describe("ProductCard", () => {
  it("shows sale pricing, product metadata, stock, and the detail destination", async () => {
    renderCard();

    expect(await screen.findByRole("img", { name: "Mechanical keyboard" })).toHaveAttribute(
      "src",
      product.image,
    );
    expect(screen.getByText("Example")).toBeInTheDocument();
    expect(screen.getByText("Tactile and compact.")).toBeInTheDocument();
    expect(screen.getByText("$79.99")).toBeInTheDocument();
    expect(screen.getByText("$99.99")).toHaveClass("line-through");
    expect(screen.getByText("8 in stock")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View product" })).toHaveAttribute(
      "href",
      "/shop/42",
    );
  });
});
