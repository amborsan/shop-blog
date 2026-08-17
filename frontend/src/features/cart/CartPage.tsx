import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { toAppError } from "../../lib/api/errors";
import {
  cartQueryOptions,
  useClearCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from "./cart.queries";
import type { CartItem } from "./cart.schemas";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function CartPage() {
  const cartQuery = useQuery(cartQueryOptions());
  const updateMutation = useUpdateCartItem();
  const removeMutation = useRemoveCartItem();
  const clearMutation = useClearCart();
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();

  function resetFeedback() {
    setStatus(undefined);
    setError(undefined);
  }

  async function updateLine(item: CartItem, quantity: number) {
    resetFeedback();
    try {
      await updateMutation.mutateAsync({ itemId: item.id, quantity });
      setStatus("Cart updated");
    } catch (mutationError) {
      setError(toAppError(mutationError).message);
    }
  }

  async function removeLine(item: CartItem) {
    if (!window.confirm(`Remove ${item.name} from your cart?`)) return;
    resetFeedback();
    try {
      await removeMutation.mutateAsync({ itemId: item.id });
      setStatus(`${item.name} removed`);
    } catch (mutationError) {
      setError(toAppError(mutationError).message);
    }
  }

  async function clear() {
    if (!window.confirm("Remove all items from your cart?")) return;
    resetFeedback();
    try {
      await clearMutation.mutateAsync();
      setStatus("Cart cleared");
    } catch (mutationError) {
      setError(toAppError(mutationError).message);
    }
  }

  if (cartQuery.isPending) {
    return <div role="status" className="py-16 text-center">Loading cart…</div>;
  }

  if (cartQuery.isError) {
    return (
      <div role="alert" className="alert alert-error">
        <span>{toAppError(cartQuery.error).message}</span>
        <button type="button" className="btn btn-sm" onClick={() => void cartQuery.refetch()}>Try again</button>
      </div>
    );
  }

  const cart = cartQuery.data;

  return (
    <section className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">Order</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight">Your cart</h1>
        <p className="mt-2 opacity-70">Review quantities and totals before checkout.</p>
      </header>

      {status ? <div role="status" className="alert alert-success"><span>{status}</span></div> : null}
      {error ? <div role="alert" className="alert alert-error"><span>{error}</span></div> : null}

      {cart.items.length === 0 ? (
        <div className="card border border-base-300 bg-base-100 shadow-sm">
          <div className="card-body items-center text-center">
            <h2 className="card-title">Your cart is empty</h2>
            <p className="opacity-70">Choose a product to get started.</p>
            <Link
              to="/shop"
              search={{ page: 1, limit: 12 }}
              className="btn btn-primary"
            >
              Browse products
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-4">
            {cart.items.map((item) => {
              const updating = updateMutation.isPending && updateMutation.variables.itemId === item.id;
              const removing = removeMutation.isPending && removeMutation.variables.itemId === item.id;
              const pending = updating || removing || clearMutation.isPending;
              return (
                <CartLine
                  key={`${item.id}-${item.quantity}-${item.stock}`}
                  item={item}
                  pending={pending}
                  updating={updating}
                  onUpdate={updateLine}
                  onRemove={removeLine}
                />
              );
            })}
          </div>

          <aside className="card h-fit border border-base-300 bg-base-100 shadow-sm">
            <div className="card-body">
              <h2 className="card-title">Summary</h2>
              <dl className="space-y-3">
                <div className="flex justify-between gap-4">
                  <dt>Total quantity</dt>
                  <dd className="font-semibold">{cart.summary.quantity}</dd>
                </div>
                <div className="flex justify-between gap-4 border-t border-base-300 pt-3 text-lg">
                  <dt>Subtotal</dt>
                  <dd className="font-bold">{currency.format(cart.summary.subtotal)}</dd>
                </div>
              </dl>
              <Link to="/checkout" className="btn btn-primary mt-2">Continue to checkout</Link>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={clearMutation.isPending}
                onClick={() => void clear()}
              >
                {clearMutation.isPending ? "Clearing…" : "Clear cart"}
              </button>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}

function CartLine({
  item,
  pending,
  updating,
  onUpdate,
  onRemove,
}: {
  item: CartItem;
  pending: boolean;
  updating: boolean;
  onUpdate: (item: CartItem, quantity: number) => Promise<void>;
  onRemove: (item: CartItem) => Promise<void>;
}) {
  const [quantity, setQuantity] = useState(String(item.quantity));

  function validQuantity() {
    const parsed = Number.parseInt(quantity, 10);
    return Number.isFinite(parsed) && parsed >= 1 && parsed <= item.stock
      ? parsed
      : null;
  }

  const selectedQuantity = validQuantity();

  return (
    <article role="group" aria-label={item.name} className="card border border-base-300 bg-base-100 shadow-sm">
      <div className="card-body grid gap-4 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-center">
        <figure className="grid aspect-square place-items-center overflow-hidden rounded-box bg-base-200 p-2">
          {item.image ? <img src={item.image} alt="" className="h-full w-full object-contain" /> : <span className="text-xs opacity-50">No image</span>}
        </figure>
        <div>
          <h2 className="text-lg font-bold">{item.name}</h2>
          <p className="text-sm opacity-70">{currency.format(item.unitPrice)} each</p>
          <p className="mt-1 font-semibold">Line subtotal: {currency.format(item.subtotal)}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2 sm:max-w-64 sm:justify-end">
          <label className="form-control w-24">
            <span className="label-text mb-1 text-sm">Quantity</span>
            <input
              aria-label={`Quantity for ${item.name}`}
              type="number"
              min={1}
              max={item.stock}
              value={quantity}
              disabled={pending}
              onChange={(event) => setQuantity(event.target.value)}
              className="input input-bordered w-full"
            />
          </label>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            aria-label={`Update ${item.name}`}
            disabled={pending || selectedQuantity === null || selectedQuantity === item.quantity}
            onClick={() => selectedQuantity === null ? undefined : void onUpdate(item, selectedQuantity)}
          >
            {updating ? "Updating…" : "Update"}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm text-error"
            aria-label={`Remove ${item.name}`}
            disabled={pending}
            onClick={() => void onRemove(item)}
          >
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}
