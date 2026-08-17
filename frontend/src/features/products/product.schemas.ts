import { z } from "zod";

const optionalIdSchema = z.number().int().positive().nullable();

export const productSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1),
  price: z.number().nonnegative(),
  regularPrice: z.number().nonnegative(),
  salePrice: z.number().nonnegative().nullable(),
  category: z.string().trim().min(1),
  categoryId: optionalIdSchema,
  brand: z.string().trim().min(1).nullable(),
  brandId: optionalIdSchema,
  image: z.union([z.literal(""), z.url()]),
  description: z.string(),
  excerpt: z.string(),
  sku: z.string(),
  stock: z.number().int().nonnegative(),
  inStock: z.boolean(),
});

export const paginationSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().min(1).max(50),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().positive(),
});

export const productListResponseSchema = z.object({
  data: z.array(productSchema),
  pagination: paginationSchema,
});

export const productDetailResponseSchema = z.object({
  data: productSchema,
});

const optionalFilterSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    return value.trim() || undefined;
  },
  z.string().max(100).optional().catch(undefined),
);

export const productSearchSchema = z.object({
  search: optionalFilterSchema,
  category: optionalFilterSchema,
  brand: optionalFilterSchema,
  page: z.coerce.number().int().positive().catch(1),
  limit: z.coerce.number().int().min(1).max(50).catch(12),
});

export type Product = z.infer<typeof productSchema>;
export type ProductListResponse = z.infer<typeof productListResponseSchema>;
export type ProductSearch = z.infer<typeof productSearchSchema>;
