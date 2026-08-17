import type { ReactNode } from "react";

interface ResourceOverviewProps {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

export function ResourceOverview({ eyebrow, title, description, actions }: ResourceOverviewProps) {
  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">{eyebrow}</p>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 max-w-2xl opacity-70">{description}</p>
        </div>
        {actions}
      </div>
      <div className="card border border-dashed border-base-300 bg-base-100">
        <div className="card-body items-start">
          <h2 className="card-title text-lg">Data view ready for integration</h2>
          <p className="max-w-2xl text-sm opacity-70">This route and layout are established. Its validated query, loading, empty, error, and editing states are built in the next resource slice.</p>
        </div>
      </div>
    </section>
  );
}
