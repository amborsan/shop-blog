import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { toAppError } from "../../lib/api/errors";
import { cartKeys, cartQueryOptions } from "../cart/cart.queries";
import type { Cart } from "../cart/cart.schemas";
import { orderKeys } from "../orders/orders.queries";
import { checkout } from "./checkout.api";
import { checkoutInputSchema } from "./checkout.schemas";
import type { CheckoutInput } from "./checkout.schemas";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const emptyCart: Cart = { id: null, items: [], summary: { itemCount: 0, quantity: 0, subtotal: 0 } };
type CheckoutField = keyof CheckoutInput;
type TextField = Exclude<CheckoutField, "paymentMethod">;
type FieldErrors = Partial<Record<CheckoutField, string>>;
const fieldLabels: Record<TextField, string> = {
  shippingName: "Full name",
  shippingAddress: "Street address",
  shippingCity: "City",
  shippingCountry: "Country",
  shippingZipcode: "Postal code",
  notes: "Delivery notes (optional)",
};

export function CheckoutPage() {
  const cartQuery = useQuery(cartQueryOptions());
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const checkoutMutation = useMutation({ mutationFn: checkout });
  const [values, setValues] = useState<Record<TextField, string>>({
    shippingName: "", shippingAddress: "", shippingCity: "",
    shippingCountry: "", shippingZipcode: "", notes: "",
  });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string>();

  function updateField(field: TextField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    const parsed = checkoutInputSchema.safeParse({
      shippingName: values.shippingName,
      shippingAddress: values.shippingAddress,
      shippingCity: values.shippingCity,
      shippingCountry: values.shippingCountry,
      shippingZipcode: values.shippingZipcode,
      paymentMethod: "cash_on_delivery",
      ...(values.notes.trim() ? { notes: values.notes } : {}),
    });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as CheckoutField | undefined;
        if (field && !nextErrors[field]) nextErrors[field] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }
    try {
      const result = await checkoutMutation.mutateAsync(parsed.data);
      queryClient.setQueryData(cartKeys.current, emptyCart);
      await queryClient.invalidateQueries({ queryKey: orderKeys.list });
      await navigate({ to: "/orders/$orderId", params: { orderId: String(result.orderId) } });
    } catch (mutationError) {
      setError(toAppError(mutationError).message);
    }
  }

  if (cartQuery.isPending) return <div role="status" className="py-16 text-center">Loading checkout…</div>;
  if (cartQuery.isError) return <div role="alert" className="alert alert-error">{toAppError(cartQuery.error).message}</div>;
  const cart = cartQuery.data;
  if (cart.items.length === 0) {
    return <section className="card mx-auto max-w-xl border border-base-300 bg-base-100 shadow-sm"><div className="card-body items-center text-center"><h1 className="card-title text-3xl">Your cart is empty</h1><p className="opacity-70">Add an item before checking out.</p><Link to="/shop" search={{ page: 1, limit: 12 }} className="btn btn-primary">Browse products</Link></div></section>;
  }

  return (
    <section className="space-y-6">
      <header><p className="text-sm font-semibold uppercase tracking-widest text-primary">Order</p><h1 className="mt-2 text-4xl font-black tracking-tight">Checkout</h1></header>
      {error ? <div role="alert" className="alert alert-error"><span>{error}</span></div> : null}
      <form onSubmit={(event) => void submit(event)} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]" noValidate>
        <div className="card border border-base-300 bg-base-100 shadow-sm"><div className="card-body grid gap-4 sm:grid-cols-2">
          <h2 className="card-title sm:col-span-2">Shipping address</h2>
          {(Object.keys(fieldLabels) as TextField[]).map((field) => (
            <label key={field} className={`form-control ${field === "shippingAddress" || field === "notes" ? "sm:col-span-2" : ""}`}>
              <span className="label-text mb-1 font-medium">{fieldLabels[field]}</span>
              {field === "notes" ? <textarea aria-label={fieldLabels[field]} value={values[field]} maxLength={2000} disabled={checkoutMutation.isPending} aria-invalid={Boolean(fieldErrors[field])} aria-describedby={fieldErrors[field] ? `${field}-error` : undefined} onChange={(event) => updateField(field, event.target.value)} className="textarea textarea-bordered" /> : <input aria-label={fieldLabels[field]} value={values[field]} maxLength={field === "shippingAddress" ? 255 : field === "shippingZipcode" ? 20 : field === "shippingName" ? 120 : 100} disabled={checkoutMutation.isPending} aria-invalid={Boolean(fieldErrors[field])} aria-describedby={fieldErrors[field] ? `${field}-error` : undefined} onChange={(event) => updateField(field, event.target.value)} className="input input-bordered" />}
              {fieldErrors[field] ? <span id={`${field}-error`} className="mt-1 text-sm text-error">{fieldErrors[field]}</span> : null}
            </label>
          ))}
          <fieldset className="sm:col-span-2"><legend className="font-medium">Payment method</legend><label className="mt-2 flex items-center gap-3 rounded-box border border-base-300 p-4"><input type="radio" checked readOnly className="radio radio-primary" /><span>Cash on delivery</span></label></fieldset>
        </div></div>
        <aside className="card h-fit border border-base-300 bg-base-100 shadow-sm"><div className="card-body">
          <h2 className="card-title">Order summary</h2>
          <dl className="space-y-3"><div className="flex justify-between"><dt>Items</dt><dd>{cart.summary.quantity}</dd></div><div className="flex justify-between"><dt>Subtotal</dt><dd>{currency.format(cart.summary.subtotal)}</dd></div><div className="flex justify-between"><dt>Shipping</dt><dd>{currency.format(0)}</dd></div><div className="flex justify-between"><dt>Tax</dt><dd>{currency.format(0)}</dd></div><div className="flex justify-between border-t border-base-300 pt-3 text-lg font-bold"><dt>Total</dt><dd>{currency.format(cart.summary.subtotal)}</dd></div></dl>
          <button type="submit" className="btn btn-primary" disabled={checkoutMutation.isPending}>{checkoutMutation.isPending ? "Placing order…" : "Place order"}</button>
          <Link to="/cart" className="btn btn-ghost btn-sm">Return to cart</Link>
        </div></aside>
      </form>
    </section>
  );
}
