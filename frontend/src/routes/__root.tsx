import type { QueryClient } from "@tanstack/react-query";
import { Link, Outlet, createRootRouteWithContext } from "@tanstack/react-router";

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootRoute,
  notFoundComponent: NotFoundPage,
});

function RootRoute() {
  return <Outlet />;
}

function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-base-200 p-6">
      <div className="card max-w-md bg-base-100 shadow-xl">
        <div className="card-body text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">404</p>
          <h1 className="card-title justify-center text-3xl">Page not found</h1>
          <p className="opacity-70">The page you requested does not exist.</p>
          <Link to="/" className="btn btn-primary mt-3">Return home</Link>
        </div>
      </div>
    </main>
  );
}
