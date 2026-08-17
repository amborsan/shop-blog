import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { sessionQueryOptions } from "../features/auth/auth.queries";
import { toAppError } from "../lib/api/errors";
import { queryClient } from "../lib/query/queryClient";

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return <QueryClientProvider client={queryClient}><SessionBootstrap>{children}</SessionBootstrap></QueryClientProvider>;
}

export function SessionBootstrap({ children }: AppProvidersProps) {
  const sessionQuery = useQuery(sessionQueryOptions());

  if (sessionQuery.isPending) {
    return <div role="status" aria-label="Loading session" className="grid min-h-screen place-items-center">Loading session…</div>;
  }

  if (sessionQuery.isError) {
    return (
      <main className="grid min-h-screen place-items-center bg-base-200 p-6">
        <div role="alert" className="alert alert-error max-w-lg">
          <span>{toAppError(sessionQuery.error).message}</span>
          <button className="btn btn-sm" onClick={() => void sessionQuery.refetch()}>Retry session</button>
        </div>
      </main>
    );
  }

  return children;
}
