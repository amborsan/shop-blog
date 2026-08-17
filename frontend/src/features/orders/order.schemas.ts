import { z } from "zod";

const positiveIntegerSchema = z.number().int().positive().safe();
const moneySchema = z.number().nonnegative().multipleOf(0.01);

export const orderSummarySchema = z.strictObject({
  id: positiveIntegerSchema,
  total: moneySchema,
  paymentMethod: z.string().trim().min(1),
  orderStatus: z.string().trim().min(1),
  shippingStatus: z.string().trim().min(1),
  createdAt: z.string().datetime(),
  itemCount: z.number().int().nonnegative().safe(),
});

export const orderItemSchema = z.strictObject({
  id: positiveIntegerSchema,
  productId: positiveIntegerSchema.nullable(),
  name: z.string().trim().min(1),
  image: z.string(),
  quantity: positiveIntegerSchema,
  unitPrice: moneySchema,
  subtotal: moneySchema,
});

export const orderDetailSchema = orderSummarySchema.extend({
  shippingName: z.string().trim().min(1),
  shippingAddress: z.string().trim().min(1),
  shippingCity: z.string().trim().min(1),
  shippingCountry: z.string().trim().min(1),
  shippingZipcode: z.string().trim().min(1),
  notes: z.string().nullable(),
  items: z.array(orderItemSchema),
}).strict();

export const orderListResponseSchema = z.strictObject({ data: z.array(orderSummarySchema) });
export const orderDetailResponseSchema = z.strictObject({ data: orderDetailSchema });
export const orderIdSchema = z.coerce.number().int().positive().safe();

export type OrderSummary = z.infer<typeof orderSummarySchema>;
export type OrderDetail = z.infer<typeof orderDetailSchema>;
