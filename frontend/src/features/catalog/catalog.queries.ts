import { queryOptions } from "@tanstack/react-query";

import { listBrands, listCategories } from "./catalog.api";

export const categoriesQueryOptions = () =>
  queryOptions({ queryKey: ["categories"], queryFn: listCategories });

export const brandsQueryOptions = () =>
  queryOptions({ queryKey: ["brands"], queryFn: listBrands });
