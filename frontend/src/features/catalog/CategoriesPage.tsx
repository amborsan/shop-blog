import { useQuery } from "@tanstack/react-query";
import type { UseQueryResult } from "@tanstack/react-query";
import { toAppError } from "../../lib/api/errors";
import { categoriesQueryOptions } from "./catalog.queries";
import { DiscoveryGrid } from "./DiscoveryGrid";
import type { DiscoveryItem } from "./DiscoveryGrid";

export function CategoriesPage() {
  const query = useQuery(categoriesQueryOptions());
  return <DiscoveryPage title="Shop by category" description="Explore the catalog by product category." query={query} filter="category" />;
}

interface DiscoveryPageProps {
  title: string;
  description: string;
  query: UseQueryResult<DiscoveryItem[], Error>;
  filter: "category" | "brand";
}

function DiscoveryPage({ title, description, query, filter }: DiscoveryPageProps) {
  return <div className="space-y-8"><header><p className="text-sm font-semibold uppercase tracking-wider text-primary">Catalog</p><h1 className="text-4xl font-black tracking-tight">{title}</h1><p className="mt-2 opacity-70">{description}</p></header>{query.isPending ? <div aria-label="Loading catalog" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <div key={index} className="h-72 animate-pulse rounded-box bg-base-300" />)}</div> : null}{query.isError ? <div role="alert" className="alert alert-error"><span>{toAppError(query.error).message}</span></div> : null}{query.data?.length === 0 ? <div className="rounded-box border border-dashed border-base-300 bg-base-100 p-12 text-center">No {filter === "brand" ? "brands" : "categories"} are available.</div> : null}{query.data?.length ? <DiscoveryGrid items={query.data} filter={filter} /> : null}</div>;
}

export { DiscoveryPage };
