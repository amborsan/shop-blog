import { z } from "zod";

export const checkoutInput = z.object({
  shippingName: z.string().trim().min(2).max(120),
  shippingAddress: z.string().trim().min(5).max(255),
  shippingCity: z.string().trim().min(2).max(100),
  shippingCountry: z.string().trim().min(2).max(100),
  shippingZipcode: z.string().trim().min(2).max(20),
  paymentMethod: z.literal("cash_on_delivery"),
  notes: z.string().trim().max(2000).optional(),
}).strict();

export const orderParams = z.strictObject({
  orderId: z.coerce.number().int().positive().safe(),
});
