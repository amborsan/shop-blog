import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosResponse } from "axios";
import { afterEach, describe, expect, it } from "vitest";

import { cartKeys } from "../cart/cart.queries";
import type { Cart } from "../cart/cart.schemas";
import { http } from "../../lib/api/http";
import type { Product } from "./product.schemas";
import { ProductDetailPage } from "./ProductDetailPage";
import { productKeys } from "./products.queries";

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

const returnedCart: Cart = {
  id: 7,
  items: [{
    id: 11,
    productId: 42,
    name: product.name,
    image: product.image,
    quantity: 1,
    stock: product.stock,
    unitPrice: product.price,
    subtotal: product.price,
  }],
  summary: { itemCount: 1, quantity: 1, subtotal: product.price },
};

const originalAdapter = http.defaults.adapter;

function renderProduct() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  });
  queryClient.setQueryData(productKeys.detail(product.id), product);
  render(
    <QueryClientProvider client={queryClient}>
      <ProductDetailPage productId={product.id} />
    </QueryClientProvider>,
  );
  return queryClient;
}

afterEach(() => {
  http.defaults.adapter = originalAdapter;
});

describe("ProductDetailPage", () => {
  it("renders API product details and a stock-bounded quantity input", async () => {
    renderProduct();

    expect(await screen.findByRole("heading", { name: product.name })).toBeInTheDocument();
    expect(screen.getByText("Example")).toBeInTheDocument();
    expect(screen.getByText("SKU: KEY-001")).toBeInTheDocument();
    expect(screen.getByText("$79.99")).toBeInTheDocument();
    expect(screen.getByText("$99.99")).toHaveClass("line-through");
    expect(screen.getByText(product.description)).toBeInTheDocument();
    expect(screen.getByText("8 available")).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Quantity" })).toHaveAttribute("max", "8");
  });

  it("adds the selected product and writes the returned cart to the current cache", async () => {
    const requests: Array<{ method?: string; url?: string; data?: unknown }> = [];
    http.defaults.adapter = async (config) => {
      requests.push({ method: config.method, url: config.url, data: config.data });
      return {
        config,
        data: { data: returnedCart },
        headers: {},
        status: 201,
        statusText: "Created",
      } satisfies AxiosResponse;
    };
    const queryClient = renderProduct();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Add to cart" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Added to cart");
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ method: "post", url: "/cart/items" });
    expect(JSON.parse(String(requests[0]?.data))).toEqual({ productId: 42, quantity: 1 });
    expect(queryClient.getQueryData(cartKeys.current)).toEqual(returnedCart);
  });

  it("keeps the selected quantity after a retryable stock failure", async () => {
    http.defaults.adapter = async (config) => Promise.reject({
      isAxiosError: true,
      message: "Request failed with status code 409",
      config,
      response: {
        config,
        data: { message: "Only 2 units remain", code: "INSUFFICIENT_STOCK" },
        headers: {},
        status: 409,
        statusText: "Conflict",
      } satisfies AxiosResponse,
    });
    renderProduct();
    const user = userEvent.setup();
    const quantity = await screen.findByRole("spinbutton", { name: "Quantity" });
    await user.clear(quantity);
    await user.type(quantity, "3");

    await user.click(screen.getByRole("button", { name: "Add to cart" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only 2 units remain");
    expect(quantity).toHaveValue(3);
  });
});
