import { Link } from "@tanstack/react-router";

const highlights = [
  { title: "Browse the catalog", description: "Explore products by category and brand, with search and filtering coming in the catalog slice.", to: "/shop" as const },
  { title: "Read the latest stories", description: "Discover buying guides, product notes, and updates from the shop blog.", to: "/blog" as const },
  { title: "Manage the shop", description: "Use a dedicated workspace for catalog, content, orders, and users.", to: "/admin" as const },
];

export function HomePage() {
  return (
    <div className="space-y-12">
      <section className="hero overflow-hidden rounded-box bg-base-100 shadow-sm">
        <div className="hero-content w-full flex-col items-start px-6 py-16 sm:px-12 lg:py-24">
          <div className="badge badge-primary badge-outline">Shop &amp; Stories</div>
          <h1 className="max-w-3xl text-4xl font-black tracking-tight sm:text-6xl">Find something worth keeping</h1>
          <p className="max-w-2xl text-lg leading-8 opacity-70">A modern home for the product catalog and the stories behind it, rebuilt from the original Express shop.</p>
          <div className="flex flex-wrap gap-3 pt-3">
            <Link to="/shop" search={{ page: 1, limit: 12 }} className="btn btn-primary">Explore products</Link>
            <Link to="/blog" search={{ page: 1, limit: 10 }} className="btn btn-ghost">Read the blog</Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="highlights-heading">
        <div className="mb-5">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Explore</p>
          <h2 id="highlights-heading" className="text-3xl font-bold">One shop, two experiences</h2>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {highlights.map((highlight) => (
            <article key={highlight.title} className="card border border-base-300 bg-base-100">
              <div className="card-body">
                <h3 className="card-title">{highlight.title}</h3>
                <p className="opacity-70">{highlight.description}</p>
                <div className="card-actions mt-3"><Link to={highlight.to} className="link link-primary font-semibold">Open</Link></div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
