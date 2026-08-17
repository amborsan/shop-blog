import { CatalogResourceCard } from "./CatalogResourceCard";

export interface DiscoveryItem {
  id: number;
  name: string;
  slug: string;
  description: string;
  image: string;
  productCount: number;
}

interface DiscoveryGridProps {
  items: DiscoveryItem[];
  filter: "category" | "brand";
}

export function DiscoveryGrid({ items, filter }: DiscoveryGridProps) {
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{items.map((item) => <CatalogResourceCard key={item.id} {...item} filter={filter} />)}</div>;
}
