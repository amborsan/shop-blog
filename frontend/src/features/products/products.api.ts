import { http } from "../../lib/api/http";
import {
  productDetailResponseSchema,
  productListResponseSchema,
} from "./product.schemas";
import type { ProductSearch } from "./product.schemas";

export async function listProducts(search: ProductSearch) {
  const response = await http.get("/products", { params: search });
  return productListResponseSchema.parse(response.data);
}

export async function getProduct(id: number) {
  const response = await http.get(`/products/${id}`);
  return productDetailResponseSchema.parse(response.data).data;
}
