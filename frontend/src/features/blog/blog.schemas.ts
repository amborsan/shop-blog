import { z } from "zod";

export const postCategorySchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1),
  slug: z.string().trim().min(1),
});

export const postSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  excerpt: z.string(),
  body: z.string(),
  image: z.union([z.literal(""), z.url()]),
  date: z.iso.datetime(),
  modified: z.iso.datetime().nullable(),
  views: z.number().int().nonnegative(),
  categories: z.array(postCategorySchema),
});

const paginationSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().min(1).max(50),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().positive(),
});

export const postListResponseSchema = z.object({ data: z.array(postSchema), pagination: paginationSchema });
export const postDetailResponseSchema = z.object({ data: postSchema });
export const blogSearchSchema = z.object({
  page: z.coerce.number().int().positive().catch(1),
  limit: z.coerce.number().int().min(1).max(50).catch(10),
});

export type Post = z.infer<typeof postSchema>;
export type BlogSearch = z.infer<typeof blogSearchSchema>;
