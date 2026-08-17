import { z } from "zod";

import { http } from "../../../lib/api/http";

const adminRecordSchema = z.object({ id: z.number().int().positive() }).catchall(z.unknown());
const listResponseSchema = z.strictObject({ data: z.array(adminRecordSchema) });
const detailResponseSchema = z.strictObject({ data: adminRecordSchema });
const deleteResponseSchema = z.strictObject({
  data: z.strictObject({ id: z.number().int().positive() }),
});

export type AdminRecord = z.infer<typeof adminRecordSchema>;

export async function getAdminRecords(resource: string): Promise<AdminRecord[]> {
  const response = await http.get(`/admin/${resource}`);
  return listResponseSchema.parse(response.data).data;
}

export async function updateAdminRecord(
  resource: string,
  id: number,
  input: Record<string, unknown>,
): Promise<AdminRecord> {
  const response = await http.patch(`/admin/${resource}/${id}`, input);
  return detailResponseSchema.parse(response.data).data;
}

export async function deleteAdminRecord(resource: string, id: number): Promise<number> {
  const response = await http.delete(`/admin/${resource}/${id}`);
  return deleteResponseSchema.parse(response.data).data.id;
}
