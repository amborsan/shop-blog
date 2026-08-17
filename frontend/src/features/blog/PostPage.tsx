import { useQuery } from "@tanstack/react-query";
import { toAppError } from "../../lib/api/errors";
import { postQueryOptions } from "./blog.queries";

interface PostPageProps { slug: string }

const dateFormatter = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric" });

export function PostPage({ slug }: PostPageProps) {
  const query = useQuery(postQueryOptions(slug));
  if (query.isPending) return <div aria-label="Loading article" className="mx-auto h-[40rem] max-w-4xl animate-pulse rounded-box bg-base-300" />;
  if (query.isError) return <div role="alert" className="alert alert-error"><span>{toAppError(query.error).message}</span></div>;

  const post = query.data;
  return <article className="mx-auto max-w-4xl"><a href="/blog" className="link link-hover text-sm opacity-70">← Back to all posts</a><header className="mt-8 text-center"><div className="mb-4 flex flex-wrap justify-center gap-2">{post.categories.map((category) => <span key={category.id} className="badge badge-secondary">{category.name}</span>)}</div><h1 className="text-4xl font-black tracking-tight sm:text-6xl">{post.title}</h1><div className="mt-5 flex flex-wrap justify-center gap-4 text-sm opacity-60"><time dateTime={post.date}>{dateFormatter.format(new Date(post.date))}</time><span>{post.views} views</span></div>{post.excerpt ? <p className="mx-auto mt-6 max-w-2xl text-xl leading-8 opacity-75">{post.excerpt}</p> : null}</header>{post.image ? <figure className="my-10 overflow-hidden rounded-box border border-base-300 bg-base-100"><img src={post.image} alt={post.title} className="max-h-[32rem] w-full object-cover" /></figure> : null}<div className="rounded-box border border-base-300 bg-base-100 p-6 sm:p-10"><div className="whitespace-pre-wrap text-base leading-8 opacity-90">{post.body || "This article has no content."}</div></div></article>;
}
