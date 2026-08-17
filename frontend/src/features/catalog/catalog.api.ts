import { http } from "../../lib/api/http";
import { brandListSchema, categoryListSchema } from "./catalog.schemas";

export async function listCategories() {
  const response = await http.get("/categories");
  return categoryListSchema.parse(response.data).data;
}

export async function listBrands() {
  const response = await http.get("/brands");
  return brandListSchema.parse(response.data).data;
}
