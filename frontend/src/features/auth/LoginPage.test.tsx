import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { authKeys } from "./auth.queries";
import { LoginPage } from "./LoginPage";
import { safeLoginRedirect } from "./auth.navigation";

const { loginMutation } = vi.hoisted(() => ({
  loginMutation: {
    isPending: false,
    mutateAsync: vi.fn(),
  },
}));

vi.mock("./auth.queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./auth.queries")>()),
  useLogin: () => loginMutation,
}));

function renderLogin(redirect?: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
  const root = createRootRoute();
  const login = createRoute({
    getParentRoute: () => root,
    path: "/login",
    component: () => <LoginPage redirect={redirect} />,
  });
  const home = createRoute({ getParentRoute: () => root, path: "/", component: () => <h1>Home</h1> });
  const orders = createRoute({ getParentRoute: () => root, path: "/orders", component: () => <h1>Orders</h1> });
  const router = createRouter({
    routeTree: root.addChildren([login, home, orders]),
    history: createMemoryHistory({ initialEntries: ["/login"] }),
  });

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return { invalidateQueries };
}

describe("safeLoginRedirect", () => {
  it.each(["//evil.example", "https://evil.example", "javascript:alert(1)", "/\\evil.example", "orders"])(
    "rejects the unsafe redirect %s",
    (redirect) => {
      expect(safeLoginRedirect(redirect)).toBe("/");
    },
  );

  it("accepts one-root internal paths including search and hash", () => {
    expect(safeLoginRedirect("/orders?status=open#recent")).toBe("/orders?status=open#recent");
  });
});

describe("LoginPage", () => {
  it("associates validation errors and does not submit invalid credentials", async () => {
    renderLogin();
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Sign in" }));

    expect(loginMutation.mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Login")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Password must contain at least 8 characters");
  });

  it("keeps entered values and shows the API message when authentication fails", async () => {
    loginMutation.mutateAsync.mockRejectedValueOnce({
      isAxiosError: true,
      message: "Request failed",
      response: { status: 401, data: { message: "Invalid login or password" } },
    });
    renderLogin();
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Login"), "ava.shop");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid login or password");
    expect(screen.getByLabelText("Login")).toHaveValue("ava.shop");
  });

  it("submits the schema payload, invalidates the session, and follows a safe redirect", async () => {
    loginMutation.mutateAsync.mockResolvedValueOnce(undefined);
    const { invalidateQueries } = renderLogin("/orders");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Login"), "ava.shop");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(loginMutation.mutateAsync).toHaveBeenCalledWith({ login: "ava.shop", password: "password123" });
    await waitFor(() => expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: authKeys.session }));
    expect(await screen.findByRole("heading", { name: "Orders" })).toBeInTheDocument();
  });

  it("falls back home after success when the redirect is unsafe", async () => {
    loginMutation.mutateAsync.mockResolvedValueOnce(undefined);
    renderLogin("//evil.example");
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText("Login"), "ava.shop");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
  });
});
