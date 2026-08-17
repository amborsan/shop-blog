import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { authKeys } from "../../features/auth/auth.queries";
import type { Session } from "../../features/auth/auth.schemas";
import { AdminLayout } from "./AdminLayout";
import { PublicLayout } from "./PublicLayout";

function renderAt(path: string, element: React.ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  const session: Session = path.startsWith("/admin")
    ? {
        authenticated: true,
        user: { id: 1, username: "admin", email: "admin@example.com", firstName: "Admin", lastName: "User", groupId: 1, groupName: "ADMIN" },
        csrfToken: "admin-token",
      }
    : { authenticated: false, user: null, csrfToken: "guest-token" };
  queryClient.setQueryData(authKeys.session, session);
  const rootRoute = createRootRoute();
  const pageRoute = createRoute({
    getParentRoute: () => rootRoute,
    path,
    component: () => element,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("application layouts", () => {
  it("renders public shop navigation around storefront content", async () => {
    renderAt(
      "/",
      <PublicLayout>
        <p>Storefront content</p>
      </PublicLayout>,
    );

    const navigation = await screen.findByRole("navigation", { name: "Main" });
    expect(navigation).toBeInTheDocument();
    expect(within(navigation).getByRole("link", { name: "Shop" })).toHaveAttribute(
      "href",
      "/shop",
    );
    expect(screen.getByText("Storefront content")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Switch to (light|dark) theme/ })).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Open navigation" }));
    const mobileNavigation = screen.getByRole("navigation", { name: "Main mobile" });
    expect(within(mobileNavigation).getByRole("link", { name: "Categories" })).toHaveAttribute("href", "/categories");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("navigation", { name: "Main mobile" })).not.toBeInTheDocument();
  });

  it("renders separate admin navigation around management content", async () => {
    renderAt(
      "/admin",
      <AdminLayout>
        <p>Management content</p>
      </AdminLayout>,
    );

    expect(await screen.findByRole("navigation", { name: "Admin" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Products" })).toHaveAttribute(
      "href",
      "/admin/products",
    );
    expect(screen.getByText("Management content")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open admin navigation" })).toHaveAttribute("aria-controls", "admin-navigation");
    expect(screen.getByRole("button", { name: /Switch to (light|dark) theme/ })).toBeInTheDocument();
  });
});
