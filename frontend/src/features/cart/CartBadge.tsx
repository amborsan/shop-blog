import { useQuery } from "@tanstack/react-query";

import { cartQueryOptions } from "./cart.queries";

export function CartBadge() {
  const cartQuery = useQuery(cartQueryOptions());
  const quantity = cartQuery.data?.summary.quantity ?? 0;

  return (
    <span className="inline-flex items-center gap-2">
      <span>Cart</span>
      <span
        aria-label={`${quantity} items in cart`}
        aria-live="polite"
        className="badge badge-sm min-w-6 tabular-nums"
      >
        {quantity}
      </span>
    </span>
  );
}
