import { Link } from "@tanstack/react-router";

import type { Product } from "./product.schemas";

interface ProductCardProps {
  product: Product;
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export function ProductCard({ product }: ProductCardProps) {
  const hasSale =
    product.salePrice !== null && product.salePrice < product.regularPrice;

  return (
    <article className="card h-full overflow-hidden border border-base-300 bg-base-100 shadow-sm transition-shadow hover:shadow-md">
      <figure className="relative aspect-[4/3] bg-base-200 p-4">
        {product.image ? (
          <img
            src={product.image}
            alt={product.name}
            className="h-full w-full object-contain"
            loading="lazy"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-sm opacity-50">
            No image available
          </div>
        )}
        {product.brand ? (
          <span className="badge badge-secondary absolute top-3 right-3">
            {product.brand}
          </span>
        ) : null}
      </figure>

      <div className="card-body gap-3 p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider opacity-60">
            {product.category}
          </p>
          <h2 className="card-title mt-1 line-clamp-2 text-lg">{product.name}</h2>
        </div>

        <p className="line-clamp-2 min-h-10 text-sm opacity-70">
          {product.excerpt || product.description || "No description available."}
        </p>

        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-xl font-bold text-primary">
            {currency.format(product.price)}
          </span>
          {hasSale ? (
            <span className="text-sm line-through opacity-50">
              {currency.format(product.regularPrice)}
            </span>
          ) : null}
        </div>

        <p className={product.inStock ? "text-sm text-success" : "text-sm text-error"}>
          {product.inStock ? `${product.stock} in stock` : "Out of stock"}
        </p>

        <div className="card-actions mt-auto">
          <Link
            to="/shop/$productId"
            params={{ productId: String(product.id) }}
            className="btn btn-primary btn-sm w-full"
          >
            View product
          </Link>
        </div>
      </div>
    </article>
  );
}
