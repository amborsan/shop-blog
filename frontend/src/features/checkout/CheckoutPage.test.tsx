import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosResponse } from "axios";
import { afterEach, describe, expect, it } from "vitest";

import { http } from "../../lib/api/http";
import { cartKeys } from "../cart/cart.queries";
import type { Cart } from "../cart/cart.schemas";
import { CheckoutPage } from "./CheckoutPage";

const cart: Cart = {
  id: 7,
  items: [{ id: 11, productId: 42, name: "Keyboard", image: "", quantity: 2, stock: 8, unitPrice: 19.99, subtotal: 39.98 }],
  summary: { itemCount: 1, quantity: 2, subtotal: 39.98 },
};
const originalAdapter = http.defaults.adapter;

function renderCheckout() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } } });
  queryClient.setQueryData(cartKeys.current, cart);
  const root = createRootRoute({ component: () => <Outlet /> });
  const checkoutRoute = createRoute({ getParentRoute: () => root, path: "/checkout", component: CheckoutPage });
  const orderRoute = createRoute({ getParentRoute: () => root, path: "/orders/$orderId", component: () => <h1>Created order</h1> });
  const cartRoute = createRoute({ getParentRoute: () => root, path: "/cart", component: () => <h1>Cart</h1> });
  const shopRoute = createRoute({ getParentRoute: () => root, path: "/shop", component: () => <h1>Shop</h1> });
  const router = createRouter({ routeTree: root.addChildren([checkoutRoute, orderRoute, cartRoute, shopRoute]), history: createMemoryHistory({ initialEntries: ["/checkout"] }) });
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
  return { queryClient, router };
}

async function fillShipping(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("Full name"), "Ada Lovelace");
  await user.type(screen.getByLabelText("Street address"), "12 Analytical Engine Way");
  await user.type(screen.getByLabelText("City"), "London");
  await user.type(screen.getByLabelText("Country"), "United Kingdom");
  await user.type(screen.getByLabelText("Postal code"), "SW1A 1AA");
}

afterEach(() => { http.defaults.adapter = originalAdapter; });

describe("CheckoutPage", () => {
  it("rejects missing shipping fields before mutation and offers only cash on delivery", async () => {
    let requests = 0;
    http.defaults.adapter = async () => { requests += 1; throw new Error("must not request"); };
    renderCheckout();
    const user = userEvent.setup();

    expect(await screen.findByRole("radio", { name: "Cash on delivery" })).toBeChecked();
    expect(screen.getAllByRole("radio")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(requests).toBe(0);
    expect(screen.getByLabelText("Full name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Street address")).toHaveAttribute("aria-invalid", "true");
  });

  it("submits only strict checkout fields, clears the cart, and opens the created order", async () => {
    const requests: Array<{ method?: string; url?: string; data?: unknown }> = [];
    http.defaults.adapter = async (config) => {
      requests.push({ method: config.method, url: config.url, data: config.data });
      return { config, data: { data: { orderId: 501, subtotal: 39.98, total: 39.98, itemCount: 1 } }, headers: {}, status: 201, statusText: "Created" } satisfies AxiosResponse;
    };
    const { queryClient, router } = renderCheckout();
    const user = userEvent.setup();
    await fillShipping(user);
    await user.type(screen.getByLabelText("Delivery notes (optional)"), "Leave with concierge");
    await user.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByRole("heading", { name: "Created order" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/orders/501");
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ method: "post", url: "/checkout" });
    expect(JSON.parse(String(requests[0]?.data))).toEqual({
      shippingName: "Ada Lovelace", shippingAddress: "12 Analytical Engine Way",
      shippingCity: "London", shippingCountry: "United Kingdom",
      shippingZipcode: "SW1A 1AA", paymentMethod: "cash_on_delivery",
      notes: "Leave with concierge",
    });
    expect(queryClient.getQueryData(cartKeys.current)).toEqual({ id: null, items: [], summary: { itemCount: 0, quantity: 0, subtotal: 0 } });
  });
});
