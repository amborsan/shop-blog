import { createRouter } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import type { RouterHistory } from "@tanstack/react-router";

import { routeTree } from "../routeTree.gen";
import { queryClient } from "../lib/query/queryClient";

export function createAppRouter(history?: RouterHistory, contextQueryClient: QueryClient = queryClient) {
  return createRouter({
    routeTree,
    context: { queryClient: contextQueryClient },
    ...(history ? { history } : {}),
    defaultPreload: "intent",
    scrollRestoration: true,
  });
}

export const router = createAppRouter();

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
