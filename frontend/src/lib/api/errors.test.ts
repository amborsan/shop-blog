import { describe, expect, it } from "vitest";

import { toAppError } from "./errors";

describe("toAppError", () => {
  it("uses the API response message and status for an Axios-style failure", () => {
    const error = {
      isAxiosError: true,
      message: "Request failed",
      response: {
        status: 422,
        data: { message: "Product name is required" },
      },
    };

    expect(toAppError(error)).toEqual({
      message: "Product name is required",
      status: 422,
    });
  });

  it("returns a safe message for an unknown failure", () => {
    expect(toAppError(Symbol("unexpected"))).toEqual({
      message: "Something went wrong. Please try again.",
    });
  });
});
