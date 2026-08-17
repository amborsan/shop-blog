import { queryOptions, useQuery } from "@tanstack/react-query";

import { getOrder, getOrders } from "./orders.api";

export const orderKeys = {
  all: ["orders"] as const,
  list: ["orders", "list"] as const,
  detail: (id: number) => ["orders", "detail", id] as const,
};

export function ordersQueryOptions() {
  return queryOptions({ queryKey: orderKeys.list, queryFn: getOrders });
}

export function orderQueryOptions(orderId: number) {
  return queryOptions({
    queryKey: orderKeys.detail(orderId),
    queryFn: () => getOrder(orderId),
  });
}

export function useOrders() {
  return useQuery(ordersQueryOptions());
}

export function useOrder(orderId: number) {
  return useQuery(orderQueryOptions(orderId));
}
