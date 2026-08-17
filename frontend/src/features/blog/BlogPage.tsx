import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toAppError } from "../../lib/api/errors";
import type { BlogSearch } from "./blog.schemas";
import { postsQueryOptions } from "./blog.queries";

interface BlogPageProps {
  search: BlogSearch;
  onSearchChange: (next: BlogSearch) => void;
}

const dateFormatter = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" });

export function BlogPage({ search, onSearchChange }: BlogPageProps) {
  const query = useQuery({ ...postsQueryOptions(search), placeholderData: keepPreviousData });

  return <div className="space-y-8"><header><p className="text-sm font-semibold uppercase tracking-wider text-primary">Stories</p><h1 className="text-4xl font-black tracking-tight">Our blog</h1><p className="mt-2 max-w-2xl opacity-70">Buying guides, product notes, and news from the shop.</p></header>{query.isPending ? <div aria-label="Loading posts" className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-96 animate-pulse rounded-box bg-base-300" />)}</div> : null}{query.isError ? <div role="alert" className="alert alert-error"><span>{toAppError(query.error).message}</span></div> : null}{query.data?.data.length === 0 ? <div className="rounded-box border border-dashed border-base-300 bg-base-100 p-12 text-center">No published posts are available.</div> : null}{query.data?.data.length ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{query.data.data.map((post) => <article key={post.id} className="card overflow-hidden border border-base-300 bg-base-100 shadow-sm">{post.image ? <figure className="aspect-video bg-base-200"><img src={post.image} alt={post.title} className="h-full w-full object-cover" loading="lazy" /></figure> : null}<div className="card-body"><div className="flex justify-between gap-3 text-xs opacity-60"><time dateTime={post.date}>{dateFormatter.format(new Date(post.date))}</time><span>{post.views} views</span></div><h2 className="card-title line-clamp-2">{post.title}</h2><p className="line-clamp-3 text-sm opacity-70">{post.excerpt || "Read the full story."}</p><div className="card-actions mt-auto justify-end"><Link to="/blog/$slug" params={{ slug: post.slug }} className="btn btn-primary btn-sm">Read more</Link></div></div></article>)}</div> : null}{query.data ? <div className="flex flex-col items-center justify-between gap-3 border-t border-base-300 pt-6 sm:flex-row"><p className="text-sm opacity-70">Page {query.data.pagination.page} of {query.data.pagination.totalPages} · {query.data.pagination.total} posts</p><div className="join"><button className="btn join-item" disabled={search.page <= 1} onClick={() => onSearchChange({ ...search, page: search.page - 1 })}>Previous</button><button className="btn join-item" disabled={search.page >= query.data.pagination.totalPages} onClick={() => onSearchChange({ ...search, page: search.page + 1 })}>Next</button></div></div> : null}</div>;
}
