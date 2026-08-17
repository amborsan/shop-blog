import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { RegisterPage } from "./RegisterPage";

const { registerMutation } = vi.hoisted(() => ({
  registerMutation: {
    isPending: false,
    mutateAsync: vi.fn(),
  },
}));

vi.mock("./auth.queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./auth.queries")>()),
  useRegister: () => registerMutation,
}));

function renderRegister() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRootRoute();
  const register = createRoute({ getParentRoute: () => root, path: "/register", component: RegisterPage });
  const home = createRoute({ getParentRoute: () => root, path: "/", component: () => <h1>Home</h1> });
  const router = createRouter({
    routeTree: root.addChildren([register, home]),
    history: createMemoryHistory({ initialEntries: ["/register"] }),
  });

  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
}

async function fillValidRegistration(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText("First name"), "Ava");
  await user.type(screen.getByLabelText("Last name"), "Miller");
  await user.type(screen.getByLabelText("Username"), "ava.shop");
  await user.type(screen.getByLabelText("Email"), "AVA@example.com");
  await user.type(screen.getByLabelText("Password", { selector: "input" }), "password123");
  await user.type(screen.getByLabelText("Confirm password"), "password123");
}

describe("RegisterPage", () => {
  it("shows associated field messages and prevents submission when confirmation differs", async () => {
    renderRegister();
    const user = userEvent.setup();
    await fillValidRegistration(user);
    await user.clear(screen.getByLabelText("Confirm password"));
    await user.type(screen.getByLabelText("Confirm password"), "different123");

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(registerMutation.mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Confirm password")).toHaveAccessibleDescription("Passwords must match");
  });

  it("submits only backend fields and navigates home after success", async () => {
    registerMutation.mutateAsync.mockResolvedValueOnce(undefined);
    renderRegister();
    const user = userEvent.setup();
    await fillValidRegistration(user);

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(registerMutation.mutateAsync).toHaveBeenCalledWith({
      firstName: "Ava",
      lastName: "Miller",
      username: "ava.shop",
      email: "ava@example.com",
      password: "password123",
    });
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
  });
});
