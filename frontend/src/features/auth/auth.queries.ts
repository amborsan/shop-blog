import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { setCsrfToken } from "../../lib/api/http";
import { cartKeys } from "../cart/cart.queries";
import { getSession, login, logout, register } from "./auth.api";
import type { LoginInput, RegisterInput } from "./auth.schemas";

export const authKeys = {
  session: ["auth", "session"] as const,
};

export function sessionQueryOptions() {
  return queryOptions({
    queryKey: authKeys.session,
    queryFn: async ({ signal }) => {
      const session = await getSession({ signal });
      if (signal.aborted) {
        return session;
      }
      setCsrfToken(session.csrfToken);
      return session;
    },
    retry: false,
    staleTime: 60_000,
  });
}

export function useSession() {
  return useQuery(sessionQueryOptions());
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: LoginInput) => login(input),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: authKeys.session });
    },
    onSuccess: async (session) => {
      await queryClient.cancelQueries({ queryKey: authKeys.session });
      setCsrfToken(session.csrfToken);
      queryClient.setQueryData(authKeys.session, session);
      await queryClient.invalidateQueries({ queryKey: cartKeys.current });
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: RegisterInput) => register(input),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: authKeys.session });
    },
    onSuccess: async (session) => {
      await queryClient.cancelQueries({ queryKey: authKeys.session });
      setCsrfToken(session.csrfToken);
      queryClient.setQueryData(authKeys.session, session);
      await queryClient.invalidateQueries({ queryKey: cartKeys.current });
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: logout,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: authKeys.session });
    },
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: authKeys.session });
      setCsrfToken(null);
      await queryClient.invalidateQueries({ queryKey: authKeys.session });
    },
  });
}
