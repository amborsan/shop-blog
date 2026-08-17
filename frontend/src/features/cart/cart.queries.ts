import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from "./cart.api";
import type { AddCartItemInput } from "./cart.schemas";

export const cartKeys = {
  all: ["cart"] as const,
  current: ["cart", "current"] as const,
};

export function cartQueryOptions() {
  return queryOptions({
    queryKey: cartKeys.current,
    queryFn: getCart,
  });
}

export function useCart() {
  return useQuery(cartQueryOptions());
}

function useCartCache() {
  const queryClient = useQueryClient();
  return (cart: Awaited<ReturnType<typeof getCart>>) => {
    queryClient.setQueryData(cartKeys.current, cart);
  };
}

export function useAddCartItem() {
  const writeCart = useCartCache();
  return useMutation({
    mutationFn: (input: AddCartItemInput) => addCartItem(input),
    onSuccess: writeCart,
  });
}

export function useUpdateCartItem() {
  const writeCart = useCartCache();
  return useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: number; quantity: number }) => (
      updateCartItem(itemId, { quantity })
    ),
    onSuccess: writeCart,
  });
}

export function useRemoveCartItem() {
  const writeCart = useCartCache();
  return useMutation({
    mutationFn: ({ itemId }: { itemId: number }) => removeCartItem(itemId),
    onSuccess: writeCart,
  });
}

export function useClearCart() {
  const writeCart = useCartCache();
  return useMutation({
    mutationFn: clearCart,
    onSuccess: writeCart,
  });
}
