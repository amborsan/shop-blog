import { createFileRoute, redirect } from "@tanstack/react-router";

import { sessionQueryOptions } from "../../features/auth/auth.queries";
import { OrdersPage } from "../../features/orders/OrdersPage";

export const Route = createFileRoute("/_public/orders")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions());
    if (!session.authenticated) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
    return { session };
  },
  component: OrdersPage,
});
