import { useQuery } from "@tanstack/react-query";
import { brandsQueryOptions } from "./catalog.queries";
import { DiscoveryPage } from "./CategoriesPage";

export function BrandsPage() {
  const query = useQuery(brandsQueryOptions());
  return <DiscoveryPage title="Shop by brand" description="Browse products from every brand in the catalog." query={query} filter="brand" />;
}
