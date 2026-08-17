import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { deleteAdminRecord, getAdminRecords, updateAdminRecord } from "./admin.api";

export const adminKeys = {
  all: ["admin"] as const,
  resource: (resource: string) => ["admin", resource] as const,
};

const publicQueryRoots: Record<string, ReadonlyArray<readonly string[]>> = {
  products: [["products"], ["categories"], ["brands"]],
  categories: [["categories"], ["products"]],
  brands: [["brands"], ["products"]],
  orders: [["orders"]],
  posts: [["posts"]],
  "post-categories": [["posts"]],
};

async function invalidatePublicQueries(queryClient: ReturnType<typeof useQueryClient>, resource: string) {
  await Promise.all((publicQueryRoots[resource] ?? []).map((queryKey) => (
    queryClient.invalidateQueries({ queryKey })
  )));
}

export function adminRecordsQueryOptions(resource: string) {
  return queryOptions({
    queryKey: adminKeys.resource(resource),
    queryFn: () => getAdminRecords(resource),
  });
}

export function useAdminRecords(resource: string) {
  return useQuery(adminRecordsQueryOptions(resource));
}

export function useUpdateAdminRecord(resource: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: Record<string, unknown> }) => (
      updateAdminRecord(resource, id, input)
    ),
    onSuccess: async (updated) => {
      queryClient.setQueryData(
        adminKeys.resource(resource),
        (current: typeof updated[] | undefined) => current?.map((record) => (
          record.id === updated.id ? updated : record
        )),
      );
      await invalidatePublicQueries(queryClient, resource);
    },
  });
}

export function useDeleteAdminRecord(resource: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: number }) => deleteAdminRecord(resource, id),
    onSuccess: async (deletedId) => {
      queryClient.setQueryData(
        adminKeys.resource(resource),
        (current: Array<{ id: number }> | undefined) => current?.filter((record) => (
          record.id !== deletedId
        )),
      );
      await invalidatePublicQueries(queryClient, resource);
    },
  });
}
