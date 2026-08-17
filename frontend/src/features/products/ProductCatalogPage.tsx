import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { toAppError } from "../../lib/api/errors";
import type { ProductSearch } from "./product.schemas";
import { ProductGrid } from "./ProductGrid";
import { productsQueryOptions } from "./products.queries";

interface ProductCatalogPageProps {
  search: ProductSearch;
  onSearchChange: (next: ProductSearch) => void;
}

export function ProductCatalogPage({ search, onSearchChange }: ProductCatalogPageProps) {
  const productsQuery = useQuery({
    ...productsQueryOptions(search),
    placeholderData: keepPreviousData,
  });

  function submitFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const searchValue = String(formData.get("search") ?? "");
    const categoryValue = String(formData.get("category") ?? "");
    const brandValue = String(formData.get("brand") ?? "");
    onSearchChange({
      ...search,
      search: searchValue.trim() || undefined,
      category: categoryValue.trim() || undefined,
      brand: brandValue.trim() || undefined,
      page: 1,
    });
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Catalog</p>
        <h1 className="text-4xl font-black tracking-tight">Shop</h1>
        <p className="mt-2 max-w-2xl opacity-70">Search the complete catalog or narrow it by category.</p>
      </header>

      <form key={`${search.search ?? ""}:${search.category ?? ""}:${search.brand ?? ""}`} onSubmit={submitFilters} className="grid gap-3 rounded-box border border-base-300 bg-base-100 p-4 md:grid-cols-2 lg:grid-cols-[1fr_14rem_14rem_auto]">
        <label className="form-control">
          <span className="label-text mb-1 text-sm font-medium">Search products</span>
          <input name="search" className="input input-bordered w-full" defaultValue={search.search} placeholder="Name or description" />
        </label>
        <label className="form-control">
          <span className="label-text mb-1 text-sm font-medium">Brand</span>
          <input name="brand" className="input input-bordered w-full" defaultValue={search.brand} placeholder="Name or slug" />
        </label>
        <label className="form-control">
          <span className="label-text mb-1 text-sm font-medium">Category</span>
          <input name="category" className="input input-bordered w-full" defaultValue={search.category} placeholder="Name or slug" />
        </label>
        <button type="submit" className="btn btn-primary self-end">Apply filters</button>
      </form>

      {productsQuery.isPending ? <CatalogSkeleton /> : null}

      {productsQuery.isError ? (
        <div role="alert" className="alert alert-error">
          <span>{toAppError(productsQuery.error).message}</span>
          <button className="btn btn-sm" onClick={() => productsQuery.refetch()}>Try again</button>
        </div>
      ) : null}

      {productsQuery.data?.data.length === 0 ? (
        <div className="rounded-box border border-dashed border-base-300 bg-base-100 p-12 text-center">
          <h2 className="text-xl font-bold">No products found</h2>
          <p className="mt-2 opacity-70">Try a different search or category.</p>
        </div>
      ) : null}

      {productsQuery.data?.data.length ? <ProductGrid products={productsQuery.data.data} /> : null}

      {productsQuery.data ? (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-base-300 pt-6 sm:flex-row">
          <p className="text-sm opacity-70">
            Page {productsQuery.data.pagination.page} of {productsQuery.data.pagination.totalPages} · {productsQuery.data.pagination.total} products
          </p>
          <div className="join">
            <button className="btn join-item" disabled={search.page <= 1} onClick={() => onSearchChange({ ...search, page: search.page - 1 })}>Previous</button>
            <button className="btn join-item" disabled={search.page >= productsQuery.data.pagination.totalPages} onClick={() => onSearchChange({ ...search, page: search.page + 1 })}>Next</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CatalogSkeleton() {
  return (
    <div aria-label="Loading products" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="card h-80 animate-pulse bg-base-100"><div className="h-44 bg-base-300" /><div className="card-body"><div className="h-5 rounded bg-base-300" /><div className="h-4 rounded bg-base-300" /></div></div>
      ))}
    </div>
  );
}
