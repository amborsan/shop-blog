import { useMemo, useState } from "react";

import { toAppError } from "../../../lib/api/errors";
import type { AdminRecord } from "./admin.api";
import { useAdminRecords, useDeleteAdminRecord, useUpdateAdminRecord } from "./admin.queries";
import type { AdminColumn, AdminEditField, AdminResourceDefinition } from "./admin.resources";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function formatValue(value: unknown, column?: AdminColumn) {
  if (value === null || value === undefined || value === "") return "—";
  if (column?.format === "money") return currency.format(Number(value));
  if (column?.format === "date") {
    const parsed = new Date(String(value));
    return Number.isNaN(parsed.valueOf()) ? String(value) : date.format(parsed);
  }
  if (column?.format === "status") {
    if (value === 1 || value === "1") return "Active";
    if (value === 0 || value === "0") return "Inactive";
  }
  return String(value);
}

function fieldValue(record: AdminRecord, field: AdminEditField) {
  const value = record[field.key];
  return value === null || value === undefined ? "" : String(value);
}

function serializeField(field: AdminEditField, value: string) {
  if (field.nullable && value.trim() === "") return null;
  const numericSelect = field.type === "select" && field.options?.every((option) => /^-?\d+(\.\d+)?$/.test(option.value));
  if (field.type === "number" || numericSelect) return Number(value);
  return value;
}

export function AdminTablePage({ definition }: { definition: AdminResourceDefinition }) {
  const recordsQuery = useAdminRecords(definition.resource);
  const updateMutation = useUpdateAdminRecord(definition.resource);
  const deleteMutation = useDeleteAdminRecord(definition.resource);
  const [search, setSearch] = useState("");
  const [viewing, setViewing] = useState<AdminRecord>();
  const [editing, setEditing] = useState<AdminRecord>();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState<string>();

  const records = useMemo(() => {
    const data = recordsQuery.data ?? [];
    const term = search.trim().toLowerCase();
    return term ? data.filter((record) => Object.values(record).some((value) => (
      String(value ?? "").toLowerCase().includes(term)
    ))) : data;
  }, [recordsQuery.data, search]);

  function beginEdit(record: AdminRecord) {
    setSuccess(undefined);
    updateMutation.reset();
    setDraft(Object.fromEntries(definition.fields.map((field) => [field.key, fieldValue(record, field)])));
    setEditing(record);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const input = Object.fromEntries(definition.fields.map((field) => [
      field.key,
      serializeField(field, draft[field.key] ?? ""),
    ]));
    const updated = await updateMutation.mutateAsync({ id: editing.id, input });
    setEditing(undefined);
    setSuccess(`${definition.title} record #${updated.id} updated`);
  }

  async function remove(record: AdminRecord) {
    const confirmed = window.confirm(
      `Delete ${definition.title.toLowerCase()} record #${record.id}? This cannot be undone.`,
    );
    if (!confirmed) return;
    setSuccess(undefined);
    try {
      await deleteMutation.mutateAsync({ id: record.id });
      setSuccess(`${definition.title} record #${record.id} deleted`);
    } catch {
      // The mutation error is rendered above the table.
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">{definition.eyebrow}</p>
          <h1 className="text-3xl font-bold tracking-tight">{definition.title}</h1>
          <p className="mt-2 max-w-3xl opacity-70">{definition.description}</p>
        </div>
        <label className="form-control w-full max-w-sm">
          <span className="label-text mb-1">Search table</span>
          <input className="input input-bordered" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${definition.title.toLowerCase()}…`} />
        </label>
      </div>

      {success ? <div role="status" className="alert alert-success"><span>{success}</span></div> : null}
      {deleteMutation.isError ? <div role="alert" className="alert alert-error"><span>{toAppError(deleteMutation.error).message}</span></div> : null}
      {recordsQuery.isPending ? <div role="status" className="py-16 text-center">Loading {definition.title.toLowerCase()}…</div> : null}
      {recordsQuery.isError ? <div role="alert" className="alert alert-error"><span>{toAppError(recordsQuery.error).message}</span><button type="button" className="btn btn-sm" onClick={() => void recordsQuery.refetch()}>Try again</button></div> : null}

      {recordsQuery.isSuccess ? (
        <div className="overflow-hidden rounded-box border border-base-300 bg-base-100 shadow-sm">
          <div className="overflow-x-auto">
            <table className="table table-zebra">
              <thead><tr>{definition.columns.map((column) => <th key={column.key}>{column.label}</th>)}<th className="text-right">Actions</th></tr></thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    {definition.columns.map((column) => <td key={column.key} className={column.key === "name" || column.key === "title" || column.key === "username" ? "font-semibold" : ""}>{formatValue(record[column.key], column)}</td>)}
                    <td><div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost btn-xs" disabled={deleteMutation.isPending && deleteMutation.variables.id === record.id} onClick={() => setViewing(record)}>View</button><button type="button" className="btn btn-primary btn-xs" disabled={deleteMutation.isPending && deleteMutation.variables.id === record.id} onClick={() => beginEdit(record)}>Edit</button><button type="button" className="btn btn-error btn-outline btn-xs" disabled={deleteMutation.isPending && deleteMutation.variables.id === record.id} onClick={() => void remove(record)}>{deleteMutation.isPending && deleteMutation.variables.id === record.id ? "Deleting…" : "Delete"}</button></div></td>
                  </tr>
                ))}
                {records.length === 0 ? <tr><td colSpan={definition.columns.length + 1} className="py-12 text-center opacity-60">No matching records.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <div className="border-t border-base-300 px-4 py-3 text-sm opacity-60">Showing {records.length} of {recordsQuery.data.length} records</div>
        </div>
      ) : null}

      {viewing ? <RecordDialog title={`${definition.title} #${viewing.id}`} onClose={() => setViewing(undefined)}><dl className="grid gap-3 sm:grid-cols-2">{Object.entries(viewing).map(([key, value]) => <div key={key} className="rounded-box bg-base-200 p-3"><dt className="text-xs font-semibold uppercase tracking-wide opacity-60">{key}</dt><dd className="mt-1 break-words whitespace-pre-wrap">{formatValue(value)}</dd></div>)}</dl></RecordDialog> : null}

      {editing ? <RecordDialog title={`Edit ${definition.title.toLowerCase()} #${editing.id}`} onClose={() => setEditing(undefined)}><form className="space-y-4" onSubmit={(event) => void save(event)}>{definition.fields.map((field) => <label key={field.key} className="form-control"><span className="label-text mb-1 font-medium">{field.label}</span>{field.type === "textarea" ? <textarea className="textarea textarea-bordered min-h-28" value={draft[field.key] ?? ""} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} /> : field.type === "select" ? <select className="select select-bordered" value={draft[field.key] ?? ""} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}>{field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : <input className="input input-bordered" type={field.type === "number" ? "number" : "text"} step={field.type === "number" ? "any" : undefined} value={draft[field.key] ?? ""} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} />}</label>)}{updateMutation.isError ? <div role="alert" className="alert alert-error">{toAppError(updateMutation.error).message}</div> : null}<div className="flex justify-end gap-2"><button type="button" className="btn btn-ghost" onClick={() => setEditing(undefined)}>Cancel</button><button type="submit" className="btn btn-primary" disabled={updateMutation.isPending}>{updateMutation.isPending ? "Saving…" : "Save changes"}</button></div></form></RecordDialog> : null}
    </section>
  );
}

function RecordDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="modal modal-open" role="dialog" aria-modal="true" aria-label={title}><div className="modal-box max-h-[90vh] max-w-3xl"><div className="mb-5 flex items-start justify-between gap-4"><h2 className="text-2xl font-bold">{title}</h2><button type="button" className="btn btn-circle btn-ghost btn-sm" aria-label="Close" onClick={onClose}>✕</button></div>{children}</div><button type="button" aria-label="Close dialog" className="modal-backdrop" onClick={onClose}>close</button></div>;
}
