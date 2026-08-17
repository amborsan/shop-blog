import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Session } from "./auth.schemas";
import { AccountControls } from "./AccountControls";

const { authState, logoutMutation } = vi.hoisted(() => ({
  authState: { session: undefined as Session | undefined },
  logoutMutation: { isPending: false, mutateAsync: vi.fn() },
}));

vi.mock("./auth.queries", () => ({
  useSession: () => ({ data: authState.session }),
  useLogout: () => logoutMutation,
}));

const guest: Session = { authenticated: false, user: null, csrfToken: "guest-token" };
const customer: Session = {
  authenticated: true,
  user: { id: 1, username: "ava", email: "ava@example.com", firstName: "Ava", lastName: "Miller", groupId: 5, groupName: "CUSTOMER" },
  csrfToken: "customer-token",
};

function renderControls() {
  const root = createRootRoute();
  const paths = ["/account", "/", "/login", "/register", "/orders", "/admin"] as const;
  const routes = paths.map((path) => createRoute({
    getParentRoute: () => root,
    path,
    component: path === "/account" ? AccountControls : () => <h1>{path === "/" ? "Home" : path}</h1>,
  }));
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: ["/account"] }),
  });
  render(<RouterProvider router={router} />);
}

describe("AccountControls", () => {
  beforeEach(() => {
    authState.session = guest;
    logoutMutation.isPending = false;
    logoutMutation.mutateAsync.mockReset();
  });

  it("offers sign-in and registration controls to guests", async () => {
    renderControls();

    expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    const registrationLink = screen.getByRole("link", { name: "Create account" });
    expect(registrationLink).toHaveAttribute("href", "/register");
    expect(registrationLink).not.toHaveClass("hidden");
  });

  it("shows customer identity, orders, and logout without an admin link", async () => {
    authState.session = customer;
    renderControls();

    expect(await screen.findByText("Ava")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Orders" })).toHaveAttribute("href", "/orders");
    expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("uses the username when a preserved legacy customer has no first name", async () => {
    authState.session = {
      ...customer,
      user: { ...customer.user, username: "ali", firstName: "", lastName: "" },
    };
    renderControls();

    expect(await screen.findByText("ali")).toBeInTheDocument();
  });

  it.each(["ADMIN", "SHOP-MANAGER"])("shows Admin to the %s group", async (groupName) => {
    authState.session = { ...customer, user: { ...customer.user, groupName } };
    renderControls();

    expect(await screen.findByRole("link", { name: "Admin" })).toHaveAttribute("href", "/admin");
  });

  it.each(["admin", "Admin", "shop-manager", "Shop-Manager"])(
    "does not broaden Admin controls to the non-canonical %s group",
    async (groupName) => {
      authState.session = { ...customer, user: { ...customer.user, groupName } };
      renderControls();

      expect(await screen.findByText("Ava")).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    },
  );

  it("logs out once and returns to the storefront", async () => {
    authState.session = customer;
    let finishLogout: (() => void) | undefined;
    logoutMutation.mutateAsync.mockReturnValueOnce(new Promise<void>((resolve) => { finishLogout = resolve; }));
    renderControls();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Sign out" }));

    expect(logoutMutation.mutateAsync).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Signing out…" })).toBeDisabled();
    finishLogout?.();
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
  });
});
