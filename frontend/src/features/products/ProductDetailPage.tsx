import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { toAppError } from "../../lib/api/errors";
import { useAddCartItem } from "../cart/cart.queries";
import { productQueryOptions } from "./products.queries";

interface ProductDetailPageProps {
  productId: number;
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function ProductDetailPage({ productId }: ProductDetailPageProps) {
  const productQuery = useQuery(productQueryOptions(productId));
  const addCartItemMutation = useAddCartItem();
  const [quantity, setQuantity] = useState("1");
  const [success, setSuccess] = useState<string>();
  const [error, setError] = useState<string>();

  if (productQuery.isPending) {
    return <ProductDetailSkeleton />;
  }

  if (productQuery.isError) {
    return (
      <div role="alert" className="alert alert-error">
        <span>{toAppError(productQuery.error).message}</span>
        <button className="btn btn-sm" onClick={() => productQuery.refetch()}>Try again</button>
      </div>
    );
  }

  const product = productQuery.data;
  const hasSale = product.salePrice !== null && product.salePrice < product.regularPrice;

  async function addToCart() {
    const parsedQuantity = Number.parseInt(quantity, 10);
    const selectedQuantity = Number.isFinite(parsedQuantity)
      ? Math.min(product.stock, Math.max(1, parsedQuantity))
      : 1;
    setQuantity(String(selectedQuantity));
    setSuccess(undefined);
    setError(undefined);
    try {
      await addCartItemMutation.mutateAsync({ productId: product.id, quantity: selectedQuantity });
      setSuccess("Added to cart");
    } catch (mutationError) {
      setError(toAppError(mutationError).message);
    }
  }

  return (
    <div className="space-y-10">
      <a href="/shop" className="link link-hover text-sm opacity-70">← Back to shop</a>

      <article className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <figure className="grid aspect-square place-items-center overflow-hidden rounded-box border border-base-300 bg-base-100 p-6">
          {product.image ? (
            <img src={product.image} alt={product.name} className="h-full w-full object-contain" />
          ) : (
            <div className="text-sm opacity-50">No image available</div>
          )}
        </figure>

        <div className="flex flex-col justify-center">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {product.brand ? <span className="badge badge-secondary">{product.brand}</span> : null}
            <span className="opacity-60">{product.category}</span>
          </div>

          <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">{product.name}</h1>
          {product.sku ? <p className="mt-2 text-sm opacity-60">SKU: {product.sku}</p> : null}

          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-bold text-primary">{currency.format(product.price)}</span>
            {hasSale ? (
              <>
                <span className="text-xl line-through opacity-50">{currency.format(product.regularPrice)}</span>
                <span className="badge badge-secondary">Sale</span>
              </>
            ) : null}
          </div>

          {product.excerpt ? <p className="mt-5 text-lg leading-8 opacity-80">{product.excerpt}</p> : null}

          <div className="mt-6 rounded-box border border-base-300 bg-base-100 p-5">
            <p className={product.inStock ? "font-semibold text-success" : "font-semibold text-error"}>
              {product.inStock ? `${product.stock} available` : "Out of stock"}
            </p>
            {product.inStock ? (
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="form-control w-24">
                  <span className="label-text mb-1 text-sm font-medium">Quantity</span>
                  <input
                    aria-label="Quantity"
                    type="number"
                    min={1}
                    max={product.stock}
                    value={quantity}
                    disabled={addCartItemMutation.isPending}
                    onChange={(event) => setQuantity(event.target.value)}
                    className="input input-bordered w-full"
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={addCartItemMutation.isPending}
                  onClick={() => void addToCart()}
                >
                  {addCartItemMutation.isPending ? "Adding…" : "Add to cart"}
                </button>
              </div>
            ) : null}
            {success ? <p role="status" className="mt-3 text-sm text-success">{success}</p> : null}
            {error ? <p role="alert" className="mt-3 text-sm text-error">{error}</p> : null}
          </div>
        </div>
      </article>

      <section className="rounded-box border border-base-300 bg-base-100 p-6 sm:p-8">
        <h2 className="text-2xl font-bold">Product details</h2>
        <p className="mt-4 whitespace-pre-line leading-7 opacity-80">{product.description || "No further details available."}</p>
      </section>
    </div>
  );
}

function ProductDetailSkeleton() {
  return (
    <div aria-label="Loading product" className="grid animate-pulse gap-8 lg:grid-cols-2">
      <div className="aspect-square rounded-box bg-base-300" />
      <div className="space-y-5 py-12"><div className="h-5 w-24 rounded bg-base-300" /><div className="h-12 rounded bg-base-300" /><div className="h-8 w-36 rounded bg-base-300" /><div className="h-32 rounded bg-base-300" /></div>
    </div>
  );
}
