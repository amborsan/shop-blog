import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosAdapter, AxiosResponse } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import { http } from "../../lib/api/http";
import { CartBadge } from "./CartBadge";
import { CartPage } from "./CartPage";
import { cartKeys } from "./cart.queries";
import type { Cart } from "./cart.schemas";

const originalAdapter = http.defaults.adapter;

const cart: Cart = {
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

const emptyCart: Cart = {
  id: null,
  items: [],
  summary: { itemCount: 0, quantity: 0, subtotal: 0 },
};

function response(config: Parameters<AxiosAdapter>[0], data: unknown): AxiosResponse {
  return { config, data, headers: {}, status: 200, statusText: "OK" };
}

function renderCart(initialCart: Cart = cart) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  });
  queryClient.setQueryData(cartKeys.current, initialCart);

  const root = createRootRoute({ component: () => <Outlet /> });
  const cartRoute = createRoute({
    getParentRoute: () => root,
    path: "/cart",
    component: CartPage,
  });
  const shopRoute = createRoute({
    getParentRoute: () => root,
    path: "/shop",
    component: () => <h1>Shop</h1>,
  });
  const checkoutRoute = createRoute({
    getParentRoute: () => root,
    path: "/checkout",
    component: () => <h1>Checkout</h1>,
  });
  const router = createRouter({
    routeTree: root.addChildren([cartRoute, shopRoute, checkoutRoute]),
    history: createMemoryHistory({ initialEntries: ["/cart"] }),
  });

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return queryClient;
}

function renderBadge(initialCart: Cart) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(cartKeys.current, initialCart);
  const root = createRootRoute();
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: CartBadge,
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  http.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("CartPage", () => {
  it("replaces a line quantity and writes the returned cart directly to the current cache", async () => {
    const updated: Cart = {
      ...cart,
      items: [{ ...cart.items[0], quantity: 4, subtotal: 319.96 }, cart.items[1]],
      summary: { itemCount: 2, quantity: 5, subtotal: 335.21 },
    };
    const requests: Array<{ method?: string; url?: string; data?: unknown }> = [];
    http.defaults.adapter = async (config) => {
      requests.push({ method: config.method, url: config.url, data: config.data });
      return response(config, { data: updated });
    };
    const queryClient = renderCart();
    const user = userEvent.setup();

    const quantity = await screen.findByRole("spinbutton", { name: "Quantity for Mechanical keyboard" });
    await user.clear(quantity);
    await user.type(quantity, "4");
    await user.click(screen.getByRole("button", { name: "Update Mechanical keyboard" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Cart updated");
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ method: "patch", url: "/cart/items/11" });
    expect(JSON.parse(String(requests[0]?.data))).toEqual({ quantity: 4 });
    expect(queryClient.getQueryData(cartKeys.current)).toEqual(updated);
    expect(screen.getByText("$335.21")).toBeInTheDocument();
  });

  it("requires confirmation before removing a line", async () => {
    const remaining: Cart = {
      ...cart,
      items: [cart.items[1]],
      summary: { itemCount: 1, quantity: 1, subtotal: 15.25 },
    };
    const adapter = vi.fn<AxiosAdapter>(async (config) => response(config, { data: remaining }));
    http.defaults.adapter = adapter;
    vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    renderCart();
    const user = userEvent.setup();
    const remove = await screen.findByRole("button", { name: "Remove Mechanical keyboard" });

    await user.click(remove);
    expect(adapter).not.toHaveBeenCalled();
    await user.click(remove);

    expect(await screen.findByRole("status")).toHaveTextContent("Mechanical keyboard removed");
    expect(screen.queryByText("Mechanical keyboard")).not.toBeInTheDocument();
  });

  it("requires confirmation before clearing the whole cart", async () => {
    const adapter = vi.fn<AxiosAdapter>(async (config) => response(config, { data: emptyCart }));
    http.defaults.adapter = adapter;
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderCart();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Clear cart" }));

    expect(window.confirm).toHaveBeenCalledWith("Remove all items from your cart?");
    expect(await screen.findByRole("status")).toHaveTextContent("Cart cleared");
    expect(await screen.findByText("Your cart is empty")).toBeInTheDocument();
  });

  it("disables only the pending line controls while an update is in flight", async () => {
    let finishRequest: ((value: AxiosResponse) => void) | undefined;
    http.defaults.adapter = () => new Promise((resolve) => {
      finishRequest = (value) => resolve(value);
    });
    renderCart();
    const user = userEvent.setup();

    const quantity = await screen.findByRole("spinbutton", { name: "Quantity for Mechanical keyboard" });
    await user.clear(quantity);
    await user.type(quantity, "3");
    await user.click(screen.getByRole("button", { name: "Update Mechanical keyboard" }));

    const keyboardLine = screen.getByRole("group", { name: "Mechanical keyboard" });
    const deskMatLine = screen.getByRole("group", { name: "Desk mat" });
    expect(within(keyboardLine).getByRole("spinbutton")).toBeDisabled();
    expect(within(keyboardLine).getByRole("button", { name: "Remove Mechanical keyboard" })).toBeDisabled();
    expect(within(deskMatLine).getByRole("spinbutton")).toBeEnabled();
    expect(within(deskMatLine).getByRole("button", { name: "Remove Desk mat" })).toBeEnabled();

    const config = { headers: {} } as Parameters<AxiosAdapter>[0];
    finishRequest?.(response(config, { data: cart }));
    await waitFor(() => expect(within(keyboardLine).getByRole("spinbutton")).toBeEnabled());
  });

  it("shows the server stock-conflict message as an alert", async () => {
    http.defaults.adapter = async (config) => Promise.reject({
      isAxiosError: true,
      message: "Request failed with status code 409",
      config,
      response: {
        config,
        data: { message: "Only 3 units remain", code: "INSUFFICIENT_STOCK" },
        headers: {},
        status: 409,
        statusText: "Conflict",
      },
    });
    renderCart();
    const user = userEvent.setup();

    const quantity = await screen.findByRole("spinbutton", { name: "Quantity for Mechanical keyboard" });
    await user.clear(quantity);
    await user.type(quantity, "3");
    await user.click(screen.getByRole("button", { name: "Update Mechanical keyboard" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only 3 units remain");
  });

  it("renders an empty state that returns shoppers to the catalog", async () => {
    renderCart(emptyCart);

    expect(await screen.findByText("Your cart is empty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse products" })).toHaveAttribute(
      "href",
      "/shop?page=1&limit=12",
    );
  });

  it("offers the typed checkout destination for a non-empty cart", async () => {
    renderCart();

    expect(await screen.findByRole("link", { name: "Continue to checkout" })).toHaveAttribute("href", "/checkout");
  });
});

describe("CartBadge", () => {
  it("renders a stable, accessible zero quantity for an empty cart", async () => {
    renderBadge(emptyCart);

    expect(await screen.findByLabelText("0 items in cart")).toHaveTextContent("0");
  });
});
