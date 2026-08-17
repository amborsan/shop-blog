import { Link } from "@tanstack/react-router";

const workspaces = [
  { label: "Products", description: "Create, edit, inspect, and remove catalog products.", to: "/admin/products" as const },
  { label: "Orders", description: "Review customer orders and fulfillment information.", to: "/admin/orders" as const },
  { label: "Posts", description: "Publish and maintain shop stories and categories.", to: "/admin/posts" as const },
  { label: "Users", description: "Inspect registered customer and administrator records.", to: "/admin/users" as const },
];

export function AdminDashboardPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Overview</p>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="mt-2 max-w-2xl opacity-70">Manage the same catalog and content exposed by the extracted Express API.</p>
      </div>
      <div className="alert border border-info/20 bg-info/10 text-base-content"><span>Dashboard totals and recent activity will connect to the extracted summary endpoints in the admin data slice.</span></div>
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Management areas">
        {workspaces.map((workspace) => (
          <article key={workspace.label} className="card border border-base-300 bg-base-100">
            <div className="card-body">
              <h2 className="card-title">{workspace.label}</h2>
              <p className="text-sm opacity-70">{workspace.description}</p>
              <div className="card-actions mt-3"><Link to={workspace.to} className="btn btn-primary btn-sm">Manage</Link></div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
