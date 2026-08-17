import { http } from "../../lib/api/http";
import { checkoutInputSchema, checkoutResponseSchema } from "./checkout.schemas";
import type { CheckoutInput, CheckoutResult } from "./checkout.schemas";

export async function checkout(input: CheckoutInput): Promise<CheckoutResult> {
  const response = await http.post("/checkout", checkoutInputSchema.parse(input));
  return checkoutResponseSchema.parse(response.data).data;
}
