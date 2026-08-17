import { z } from "zod";

const positiveInteger = z.number().int().positive().safe();

export const addCartItemInput = z.strictObject({
  productId: positiveInteger,
  quantity: positiveInteger,
});

export const updateCartItemInput = z.strictObject({
  quantity: positiveInteger,
});

export const cartItemParams = z.object({
  itemId: z.coerce.number().int().positive().safe(),
});
