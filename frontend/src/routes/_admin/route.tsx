import { Link, Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { AdminLayout } from "../../components/layout/AdminLayout";
import { isAdminGroup } from "../../features/auth/auth.navigation";
import { sessionQueryOptions } from "../../features/auth/auth.queries";

export const Route = createFileRoute("/_admin")({
  beforeLoad: async ({ context, location }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions());
    if (!session.authenticated) {
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
      });
    }
    return { session };
  },
  component: AdminRoute,
});

function AdminRoute() {
  const { session } = Route.useRouteContext();

  if (!session.authenticated || !isAdminGroup(session.user.groupName)) {
    return <ForbiddenPage />;
  }

  return <AdminLayout><Outlet /></AdminLayout>;
}

function ForbiddenPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-base-200 p-6">
      <div className="card max-w-lg bg-base-100 shadow-xl">
        <div className="card-body text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-error">403</p>
          <h1 className="card-title justify-center text-3xl">Access forbidden</h1>
          <p className="opacity-70">Your account does not have access to the management workspace.</p>
          <Link to="/" className="btn btn-primary mt-3">Return to shop</Link>
        </div>
      </div>
    </main>
  );
}
