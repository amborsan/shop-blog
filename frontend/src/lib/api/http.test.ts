import type { AxiosRequestConfig } from "axios";
import { afterEach, describe, expect, it } from "vitest";

import { http, setCsrfToken } from "./http";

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

afterEach(() => {
  setCsrfToken(null);
});

describe("HTTP transport", () => {
  it("sends browser credentials with every request", () => {
    expect(http.defaults.withCredentials).toBe(true);
  });

  it("does not send a CSRF token with safe requests", async () => {
    setCsrfToken("csrf-token");

    for (const method of ["get", "head", "options"] as const) {
      expect((await requestHeaders(method)).get("X-CSRF-Token")).toBeUndefined();
    }
  });

  it("sends a CSRF token only with mutation requests when one is available", async () => {
    for (const method of ["post", "put", "patch", "delete"] as const) {
      expect((await requestHeaders(method)).get("X-CSRF-Token")).toBeUndefined();
    }

    setCsrfToken("csrf-token");

    for (const method of ["post", "put", "patch", "delete"] as const) {
      expect((await requestHeaders(method)).get("X-CSRF-Token")).toBe("csrf-token");
    }
  });
});
