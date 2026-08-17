import { z } from "zod";

const positiveIntegerSchema = z.number().int().positive().safe();
const nonnegativeIntegerSchema = z.number().int().nonnegative().safe();
const moneySchema = z.number().nonnegative().multipleOf(0.01);

export const cartItemSchema = z.strictObject({
  id: positiveIntegerSchema,
  productId: positiveIntegerSchema,
  name: z.string().trim().min(1),
  image: z.string(),
  quantity: positiveIntegerSchema,
  stock: nonnegativeIntegerSchema,
  unitPrice: moneySchema,
  subtotal: moneySchema,
});

export const cartSummarySchema = z.strictObject({
  itemCount: nonnegativeIntegerSchema,
  quantity: nonnegativeIntegerSchema,
  subtotal: moneySchema,
});

export const cartSchema = z.strictObject({
  id: positiveIntegerSchema.nullable(),
  items: z.array(cartItemSchema),
  summary: cartSummarySchema,
});

export const cartResponseSchema = z.strictObject({
  data: cartSchema,
});

export const addCartItemInputSchema = z.strictObject({
  productId: positiveIntegerSchema,
  quantity: positiveIntegerSchema,
});

export const updateCartItemInputSchema = z.strictObject({
  quantity: positiveIntegerSchema,
});

export type Cart = z.infer<typeof cartSchema>;
export type CartItem = z.infer<typeof cartItemSchema>;
export type AddCartItemInput = z.infer<typeof addCartItemInputSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemInputSchema>;
