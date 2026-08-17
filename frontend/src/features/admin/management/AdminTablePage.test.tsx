import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosResponse } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";

import { http } from "../../../lib/api/http";
import { AdminTablePage } from "./AdminTablePage";
import { adminResources } from "./admin.resources";

const product = {
  id: 3, name: "Keyboard", sku: "KEY-3", price: "49.99", salePrice: null,
  stock: 4, status: 1, brandId: 2, brand: "Acme", categoryId: 5,
  category: "Keyboards", excerpt: "Compact", description: "A compact keyboard",
  image: "keyboard.jpg", updatedAt: "2026-08-17T08:00:00.000Z",
};
const originalAdapter = http.defaults.adapter;

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <AdminTablePage definition={adminResources.products} />
    </QueryClientProvider>,
  );
  return queryClient;
}

afterEach(() => {
  http.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
});

describe("AdminTablePage", () => {
  it("lists records and exposes their complete view", async () => {
    http.defaults.adapter = async (config) => ({
      config, data: { data: [product] }, headers: {}, status: 200, statusText: "OK",
    } satisfies AxiosResponse);
    renderPage();
    const user = userEvent.setup();

    expect(await screen.findByRole("cell", { name: "Keyboard" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "$49.99" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View" }));

    const dialog = screen.getByRole("dialog", { name: "Products #3" });
    expect(within(dialog).getByText("A compact keyboard")).toBeInTheDocument();
    expect(within(dialog).getByText("Acme")).toBeInTheDocument();
  });

  it("edits an allowlisted record and replaces its cached table row", async () => {
    const requests: Array<{ method?: string; url?: string; data?: unknown }> = [];
    http.defaults.adapter = async (config) => {
      requests.push({ method: config.method, url: config.url, data: config.data });
      const updated = { ...product, name: "Updated keyboard" };
      return {
        config,
        data: config.method === "patch" ? { data: updated } : { data: [product] },
        headers: {}, status: 200, statusText: "OK",
      } satisfies AxiosResponse;
    };
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Updated keyboard");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("status")).toHaveTextContent("record #3 updated");
    expect(screen.getByRole("cell", { name: "Updated keyboard" })).toBeInTheDocument();
    const patch = requests.find((entry) => entry.method === "patch");
    expect(patch?.url).toBe("/admin/products/3");
    expect(JSON.parse(String(patch?.data))).toMatchObject({ name: "Updated keyboard", stock: 4 });
  });

  it("requires confirmation before deleting and removes the confirmed row", async () => {
    const requests: Array<{ method?: string; url?: string }> = [];
    http.defaults.adapter = async (config) => {
      requests.push({ method: config.method, url: config.url });
      return {
        config,
        data: config.method === "delete" ? { data: { id: 3 } } : { data: [product] },
        headers: {}, status: 200, statusText: "OK",
      } satisfies AxiosResponse;
    };
    vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    const queryClient = renderPage();
    queryClient.setQueryData(["products", "list", "cached"], { data: [product] });
    const user = userEvent.setup();
    const remove = await screen.findByRole("button", { name: "Delete" });

    await user.click(remove);
    expect(requests.filter((request) => request.method === "delete")).toHaveLength(0);
    await user.click(remove);

    expect(window.confirm).toHaveBeenCalledWith(
      "Delete products record #3? This cannot be undone.",
    );
    expect(await screen.findByRole("status")).toHaveTextContent("record #3 deleted");
    expect(screen.queryByRole("cell", { name: "Keyboard" })).not.toBeInTheDocument();
    expect(requests.find((request) => request.method === "delete")?.url).toBe("/admin/products/3");
    expect(queryClient.getQueryState(["products", "list", "cached"])?.isInvalidated).toBe(true);
  });
});
