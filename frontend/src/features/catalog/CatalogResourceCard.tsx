import { Link } from "@tanstack/react-router";

interface CatalogResourceCardProps {
  name: string;
  slug: string;
  description: string;
  image: string;
  productCount: number;
  filter: "category" | "brand";
}

export function CatalogResourceCard({ name, slug, description, image, productCount, filter }: CatalogResourceCardProps) {
  return (
    <article className="card h-full border border-base-300 bg-base-100 shadow-sm transition-shadow hover:shadow-md">
      <figure className="aspect-[3/2] bg-base-200 p-6">
        {image ? <img src={image} alt={name} className="h-full w-full object-contain" loading="lazy" /> : <span className="grid h-20 w-20 place-items-center rounded-full bg-primary text-3xl font-black text-primary-content">{name.charAt(0).toUpperCase()}</span>}
      </figure>
      <div className="card-body">
        <h2 className="card-title">{name}</h2>
        <p className="line-clamp-2 text-sm opacity-70">{description || `Explore products from ${name}.`}</p>
        <p className="text-sm font-semibold text-primary">{productCount} {productCount === 1 ? "product" : "products"}</p>
        <div className="card-actions mt-auto">
          <Link
            to="/shop"
            search={{ page: 1, limit: 12, [filter]: slug }}
            className="btn btn-primary btn-sm w-full"
            aria-label={`Browse ${name}`}
          >
            Browse products
          </Link>
        </div>
      </div>
    </article>
  );
}
