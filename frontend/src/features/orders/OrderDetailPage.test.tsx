import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, RouterProvider, createMemoryHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { http } from "../../lib/api/http";
import { OrderDetailPage } from "./OrderDetailPage";
import { orderKeys } from "./orders.queries";
import type { OrderDetail } from "./order.schemas";

const order: OrderDetail = {
  id: 10, total: 39.98, paymentMethod: "cash_on_delivery", orderStatus: "pending",
  shippingStatus: "pending", createdAt: "2026-08-17T08:00:00.000Z", itemCount: 1,
  shippingName: "Ada Lovelace", shippingAddress: "12 Analytical Engine Way",
  shippingCity: "London", shippingCountry: "United Kingdom", shippingZipcode: "SW1A 1AA",
  notes: "Leave with concierge",
  items: [{ id: 5, productId: 42, name: "Keyboard", image: "", quantity: 2, unitPrice: 19.99, subtotal: 39.98 }],
};
const originalAdapter = http.defaults.adapter;

function renderDetail(initial?: OrderDetail) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  if (initial) queryClient.setQueryData(orderKeys.detail(10), initial);
  const root = createRootRoute({ component: () => <Outlet /> });
  const detail = createRoute({ getParentRoute: () => root, path: "/orders/10", component: () => <OrderDetailPage orderId={10} /> });
  const list = createRoute({ getParentRoute: () => root, path: "/orders", component: () => <h1>Orders</h1> });
  const router = createRouter({ routeTree: root.addChildren([detail, list]), history: createMemoryHistory({ initialEntries: ["/orders/10"] }) });
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
}

afterEach(() => { http.defaults.adapter = originalAdapter; });

describe("OrderDetailPage", () => {
  it("renders stored shipping, status, payment, and item price snapshots", async () => {
    renderDetail(order);
    expect(await screen.findByRole("heading", { name: "Order #10" })).toBeInTheDocument();
    expect(screen.getByText("Order: pending")).toBeInTheDocument();
    expect(screen.getByText("Shipping: pending")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText(/12 Analytical Engine Way/)).toBeInTheDocument();
    expect(screen.getByText("2 × $19.99")).toBeInTheDocument();
    expect(screen.getByText("Cash on delivery")).toBeInTheDocument();
  });

  it("labels a legacy stored card payment accurately", async () => {
    renderDetail({ ...order, paymentMethod: "simulated_cc" });
    expect(await screen.findByText("Simulated card")).toBeInTheDocument();
  });

  it("uses a neutral not-found message for an owned 404", async () => {
    http.defaults.adapter = async (config) => Promise.reject({
      isAxiosError: true, message: "Request failed with status code 404", config,
      response: { config, data: { message: "Order not found", code: "ORDER_NOT_FOUND" }, headers: {}, status: 404, statusText: "Not Found" },
    });
    renderDetail();
    expect(await screen.findByRole("heading", { name: "Order not found" })).toBeInTheDocument();
    expect(screen.getByText("This order is unavailable.")).toBeInTheDocument();
  });
});
