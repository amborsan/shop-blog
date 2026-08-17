import { http } from "../../lib/api/http";
import {
  addCartItemInputSchema,
  cartResponseSchema,
  updateCartItemInputSchema,
} from "./cart.schemas";
import type { AddCartItemInput, Cart, UpdateCartItemInput } from "./cart.schemas";

function parseCartResponse(data: unknown): Cart {
  return cartResponseSchema.parse(data).data;
}

export async function getCart(): Promise<Cart> {
  const response = await http.get("/cart");
  return parseCartResponse(response.data);
}

export async function addCartItem(input: AddCartItemInput): Promise<Cart> {
  const response = await http.post("/cart/items", addCartItemInputSchema.parse(input));
  return parseCartResponse(response.data);
}

export async function updateCartItem(
  itemId: number,
  input: UpdateCartItemInput,
): Promise<Cart> {
  const response = await http.patch(
    `/cart/items/${itemId}`,
    updateCartItemInputSchema.parse(input),
  );
  return parseCartResponse(response.data);
}

export async function removeCartItem(itemId: number): Promise<Cart> {
  const response = await http.delete(`/cart/items/${itemId}`);
  return parseCartResponse(response.data);
}

export async function clearCart(): Promise<Cart> {
  const response = await http.delete("/cart");
  return parseCartResponse(response.data);
}
