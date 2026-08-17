import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import { sessionQueryOptions } from "../../features/auth/auth.queries";
import { OrderDetailPage } from "../../features/orders/OrderDetailPage";
import { orderIdSchema } from "../../features/orders/order.schemas";

export const Route = createFileRoute("/_public/orders/$orderId")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions());
    if (!session.authenticated) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
    return { session };
  },
  loader: ({ params }) => {
    const result = orderIdSchema.safeParse(params.orderId);
    if (!result.success) throw notFound();
    return { orderId: result.data };
  },
  component: OrderDetailRoute,
});

function OrderDetailRoute() {
  const { orderId } = Route.useLoaderData();
  return <OrderDetailPage orderId={orderId} />;
}
