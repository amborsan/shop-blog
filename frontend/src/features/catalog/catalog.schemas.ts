import { z } from "zod";

const imageSchema = z.union([z.literal(""), z.url()]);

export const categorySchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  description: z.string(),
  image: imageSchema,
  productCount: z.number().int().nonnegative(),
});

export const brandSchema = categorySchema.extend({
  website: z.union([z.literal(""), z.url()]),
});

export const categoryListSchema = z.object({ data: z.array(categorySchema) });
export const brandListSchema = z.object({ data: z.array(brandSchema) });

export type Category = z.infer<typeof categorySchema>;
export type Brand = z.infer<typeof brandSchema>;
