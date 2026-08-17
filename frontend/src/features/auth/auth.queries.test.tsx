import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { http, setCsrfToken } from "../../lib/api/http";
import { cartQueryOptions } from "../cart/cart.queries";
import type { Cart } from "../cart/cart.schemas";
import type { Session } from "./auth.schemas";
import { authKeys, useLogin, useRegister, useSession } from "./auth.queries";

const { getCart, getSession } = vi.hoisted(() => ({ getCart: vi.fn(), getSession: vi.fn() }));

vi.mock("./auth.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./auth.api")>()),
  getSession,
}));

vi.mock("../cart/cart.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../cart/cart.api")>()),
  getCart,
}));

const oldGuestSession: Session = {
  authenticated: false,
  user: null,
  csrfToken: "old-token",
};

const authenticatedSession: Session = {
  authenticated: true,
  user: {
    id: 17,
    username: "ava.shop",
    email: "ava@example.com",
    firstName: "Ava",
    lastName: "Miller",
    groupId: 5,
    groupName: "CUSTOMER",
  },
  csrfToken: "new-token",
};

function deferred<T>() {
  let resolve: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve: (value: T) => resolve(value) };
}

async function requestHeaders(method: AxiosRequestConfig["method"]) {
  const response = await http.request({
    method,
    url: "/transport-probe",
    adapter: async (config) => ({
      config,
      data: null,
      headers: {},
      status: 200,
      statusText: "OK",
    }),
  });

  return response.config.headers;
}

function AuthRaceProbe() {
  useSession();
  const loginMutation = useLogin();

  return <button onClick={() => loginMutation.mutate({ login: "ava.shop", password: "password" })}>Sign in</button>;
}

function CartMergeProbe() {
  useSession();
  const cartQuery = useQuery(cartQueryOptions());
  const loginMutation = useLogin();

  return (
    <div>
      <span>Cart quantity: {cartQuery.data?.summary.quantity ?? "loading"}</span>
      <button onClick={() => loginMutation.mutate({ login: "ava.shop", password: "password" })}>Sign in</button>
    </div>
  );
}

function RegistrationCartMergeProbe() {
  const cartQuery = useQuery(cartQueryOptions());
  const registerMutation = useRegister();

  return (
    <div>
      <span>Cart quantity: {cartQuery.data?.summary.quantity ?? "loading"}</span>
      <button onClick={() => registerMutation.mutate({
        firstName: "Ava",
        lastName: "Miller",
        username: "ava.shop",
        email: "ava@example.com",
        password: "password",
      })}>Create account</button>
    </div>
  );
}

describe("auth session races", () => {
  let queryClient: QueryClient;
  let originalAdapter: typeof http.defaults.adapter;

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    originalAdapter = http.defaults.adapter;
    getSession.mockReset();
    getCart.mockReset();
    setCsrfToken(null);
  });

  afterEach(() => {
    http.defaults.adapter = originalAdapter;
    queryClient.clear();
    setCsrfToken(null);
  });

  it("keeps the authenticated session and rotated CSRF token when an old session fetch resolves late", async () => {
    const oldSession = deferred<Session>();
    getSession.mockReturnValue(oldSession.promise);
    http.defaults.adapter = async (config) => ({
      config,
      data: { data: authenticatedSession },
      headers: {},
      status: 200,
      statusText: "OK",
    });
    const user = userEvent.setup();

    render(<QueryClientProvider client={queryClient}><AuthRaceProbe /></QueryClientProvider>);

    await waitFor(() => expect(getSession).toHaveBeenCalledTimes(1));
    const sessionSignal = getSession.mock.calls[0]?.[0]?.signal as AbortSignal;
    expect(sessionSignal).toBeInstanceOf(AbortSignal);
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(queryClient.getQueryData(authKeys.session)).toEqual(authenticatedSession));
    expect(sessionSignal.aborted).toBe(true);

    oldSession.resolve(oldGuestSession);

    expect((await requestHeaders("post")).get("X-CSRF-Token")).toBe("new-token");
    expect(queryClient.getQueryData(authKeys.session)).toEqual(authenticatedSession);
  });

  it("refetches the active cart after login so the merged server cart replaces guest data", async () => {
    const guestCart: Cart = {
      id: 2,
      items: [],
      summary: { itemCount: 0, quantity: 0, subtotal: 0 },
    };
    const mergedCart: Cart = {
      id: 9,
      items: [{
        id: 5,
        productId: 42,
        name: "Mechanical keyboard",
        image: "keyboard.jpg",
        quantity: 3,
        stock: 8,
        unitPrice: 79.99,
        subtotal: 239.97,
      }],
      summary: { itemCount: 1, quantity: 3, subtotal: 239.97 },
    };
    getSession.mockResolvedValue(oldGuestSession);
    getCart.mockResolvedValueOnce(guestCart).mockResolvedValueOnce(mergedCart);
    http.defaults.adapter = async (config) => ({
      config,
      data: { data: authenticatedSession },
      headers: {},
      status: 200,
      statusText: "OK",
    });
    const user = userEvent.setup();
    render(<QueryClientProvider client={queryClient}><CartMergeProbe /></QueryClientProvider>);

    expect(await screen.findByText("Cart quantity: 0")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Cart quantity: 3")).toBeInTheDocument();
    expect(getCart).toHaveBeenCalledTimes(2);
  });

  it("refetches the active cart after registration so the merged server cart replaces guest data", async () => {
    const guestCart: Cart = {
      id: 2,
      items: [],
      summary: { itemCount: 0, quantity: 0, subtotal: 0 },
    };
    const mergedCart: Cart = {
      id: 9,
      items: [{
        id: 5,
        productId: 42,
        name: "Mechanical keyboard",
        image: "keyboard.jpg",
        quantity: 3,
        stock: 8,
        unitPrice: 79.99,
        subtotal: 239.97,
      }],
      summary: { itemCount: 1, quantity: 3, subtotal: 239.97 },
    };
    getCart.mockResolvedValueOnce(guestCart).mockResolvedValueOnce(mergedCart);
    http.defaults.adapter = async (config) => ({
      config,
      data: { data: authenticatedSession },
      headers: {},
      status: 201,
      statusText: "Created",
    });
    const user = userEvent.setup();
    render(<QueryClientProvider client={queryClient}><RegistrationCartMergeProbe /></QueryClientProvider>);

    expect(await screen.findByText("Cart quantity: 0")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Cart quantity: 3")).toBeInTheDocument();
    expect(getCart).toHaveBeenCalledTimes(2);
  });
});
