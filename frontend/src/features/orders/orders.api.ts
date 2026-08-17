import { http } from "../../lib/api/http";
import { orderDetailResponseSchema, orderIdSchema, orderListResponseSchema } from "./order.schemas";
import type { OrderDetail, OrderSummary } from "./order.schemas";

export async function getOrders(): Promise<OrderSummary[]> {
  const response = await http.get("/orders");
  return orderListResponseSchema.parse(response.data).data;
}

export async function getOrder(orderId: number): Promise<OrderDetail> {
  const id = orderIdSchema.parse(orderId);
  const response = await http.get(`/orders/${id}`);
  return orderDetailResponseSchema.parse(response.data).data;
}
