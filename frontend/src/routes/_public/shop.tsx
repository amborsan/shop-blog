import { createFileRoute } from "@tanstack/react-router";
import { ProductCatalogPage } from "../../features/products/ProductCatalogPage";
import { productSearchSchema } from "../../features/products/product.schemas";
import type { ProductSearch } from "../../features/products/product.schemas";

export const Route = createFileRoute("/_public/shop")({
  validateSearch: (search) => productSearchSchema.parse(search),
  component: ShopRoute,
});

function ShopRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  function updateSearch(next: ProductSearch) {
    void navigate({ search: next });
  }

  return <ProductCatalogPage search={search} onSearchChange={updateSearch} />;
}
