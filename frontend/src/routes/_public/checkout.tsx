import { createFileRoute, redirect } from "@tanstack/react-router";

import { sessionQueryOptions } from "../../features/auth/auth.queries";
import { CheckoutPage } from "../../features/checkout/CheckoutPage";

export const Route = createFileRoute("/_public/checkout")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions());
    if (!session.authenticated) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
    return { session };
  },
  component: CheckoutPage,
});
