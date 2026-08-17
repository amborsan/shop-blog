import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import type { Session } from "../features/auth/auth.schemas";
import { authKeys } from "../features/auth/auth.queries";
import { queryClient } from "../lib/query/queryClient";
import { createAppRouter } from "./router";

const guest: Session = { authenticated: false, user: null, csrfToken: "guest-token" };
const customer: Session = {
  authenticated: true,
  user: { id: 1, username: "ava", email: "ava@example.com", firstName: "Ava", lastName: "Miller", groupId: 5, groupName: "CUSTOMER" },
  csrfToken: "customer-token",
};
const admin: Session = {
  ...customer,
  user: { ...customer.user, groupId: 1, groupName: "ADMIN" },
};

async function renderRoute(path: string) {
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [path] }),
  );

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  await router.load();
  return router;
}

describe("application router", () => {
  beforeEach(() => {
    queryClient.clear();
    queryClient.setQueryData(authKeys.session, guest);
  });

  it("renders the storefront home inside the public shell", async () => {
    await renderRoute("/");

    expect(await screen.findByRole("heading", { name: "Find something worth keeping" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
  });

  it.each(["ADMIN", "SHOP-MANAGER"])("renders the dashboard shell for the canonical %s group", async (groupName) => {
    queryClient.setQueryData(authKeys.session, {
      ...admin,
      user: { ...admin.user, groupName },
    });
    await renderRoute("/admin");

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Admin" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
  });

  it("renders the selected admin resource instead of leaving the dashboard mounted", async () => {
    queryClient.setQueryData(authKeys.session, admin);
    await renderRoute("/admin/products");

    expect(await screen.findByRole("heading", { name: "Products" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it.each(["admin", "Admin", "shop-manager", "Shop-Manager"])(
    "does not render AdminLayout for the non-canonical %s group",
    async (groupName) => {
      queryClient.setQueryData(authKeys.session, {
        ...admin,
        user: { ...admin.user, groupName },
      });
      await renderRoute("/admin");

      expect(await screen.findByRole("heading", { name: "Access forbidden" })).toBeInTheDocument();
      expect(screen.queryByRole("navigation", { name: "Admin" })).not.toBeInTheDocument();
    },
  );

  it("redirects a guest from admin to login with the intended internal URL", async () => {
    const router = await renderRoute("/admin/orders?status=open");

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/login");
    expect(router.state.location.search).toEqual({ redirect: "/admin/orders?status=open" });
  });

  it.each(["/checkout", "/orders", "/orders/10"])(
    "redirects a guest from %s to login with the intended internal URL",
    async (path) => {
      const router = await renderRoute(path);

      expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe("/login");
      expect(router.state.location.search).toEqual({ redirect: path });
    },
  );

  it("shows a forbidden page to a customer without mounting the admin shell", async () => {
    queryClient.setQueryData(authKeys.session, customer);
    await renderRoute("/admin");

    expect(await screen.findByRole("heading", { name: "Access forbidden" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Admin" })).not.toBeInTheDocument();
  });
});
