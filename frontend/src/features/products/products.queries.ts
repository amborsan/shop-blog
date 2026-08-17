import { queryOptions } from "@tanstack/react-query";

import type { ProductSearch } from "./product.schemas";
import { getProduct, listProducts } from "./products.api";

export const productKeys = {
  all: ["products"] as const,
  lists: () => [...productKeys.all, "list"] as const,
  list: (search: ProductSearch) => [...productKeys.lists(), search] as const,
  details: () => [...productKeys.all, "detail"] as const,
  detail: (id: number) => [...productKeys.details(), id] as const,
};

export function productsQueryOptions(search: ProductSearch) {
  return queryOptions({
    queryKey: productKeys.list(search),
    queryFn: () => listProducts(search),
  });
}

export function productQueryOptions(id: number) {
  return queryOptions({
    queryKey: productKeys.detail(id),
    queryFn: () => getProduct(id),
  });
}
