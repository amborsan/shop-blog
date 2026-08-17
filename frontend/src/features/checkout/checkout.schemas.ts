import { z } from "zod";

export const checkoutInputSchema = z.strictObject({
  shippingName: z.string().trim().min(2).max(120),
  shippingAddress: z.string().trim().min(5).max(255),
  shippingCity: z.string().trim().min(2).max(100),
  shippingCountry: z.string().trim().min(2).max(100),
  shippingZipcode: z.string().trim().min(2).max(20),
  paymentMethod: z.literal("cash_on_delivery"),
  notes: z.string().trim().max(2000).optional(),
});

export const checkoutResultSchema = z.strictObject({
  orderId: z.number().int().positive().safe(),
  subtotal: z.number().nonnegative().multipleOf(0.01),
  total: z.number().nonnegative().multipleOf(0.01),
  itemCount: z.number().int().positive().safe(),
});

export const checkoutResponseSchema = z.strictObject({ data: checkoutResultSchema });

export type CheckoutInput = z.infer<typeof checkoutInputSchema>;
export type CheckoutResult = z.infer<typeof checkoutResultSchema>;
