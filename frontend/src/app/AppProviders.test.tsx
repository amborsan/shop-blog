import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosRequestConfig } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { http, setCsrfToken } from "../lib/api/http";
import { queryClient } from "../lib/query/queryClient";
import { AppProviders } from "./AppProviders";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock("../features/auth/auth.api", () => ({ getSession }));

const guestSession = {
  authenticated: false as const,
  user: null,
  csrfToken: "csrf-token",
};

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

beforeEach(() => {
  queryClient.clear();
  getSession.mockReset();
  setCsrfToken(null);
});

afterEach(() => {
  cleanup();
  setCsrfToken(null);
});

describe("SessionBootstrap", () => {
  it("keeps children unavailable while the session bootstrap is pending", () => {
    getSession.mockReturnValue(new Promise(() => undefined));

    render(<AppProviders><button>Add to cart</button></AppProviders>);

    expect(screen.getByRole("status", { name: "Loading session" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to cart" })).not.toBeInTheDocument();
  });

  it("shows a retryable application error instead of its children when bootstrap fails", async () => {
    getSession.mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(guestSession);
    const user = userEvent.setup();

    render(<AppProviders><button>Sign in</button></AppProviders>);

    expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
    expect(screen.queryByRole("button", { name: "Sign in" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry session" }));

    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("renders children only after session bootstrap succeeds", async () => {
    getSession.mockResolvedValue(guestSession);

    render(<AppProviders><button>Checkout</button></AppProviders>);

    expect(await screen.findByRole("button", { name: "Checkout" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("resets the transport token between bootstrap test cases", async () => {
    expect((await requestHeaders("post")).get("X-CSRF-Token")).toBeUndefined();
  });
});
