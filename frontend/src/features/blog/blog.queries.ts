import { queryOptions } from "@tanstack/react-query";
import type { BlogSearch } from "./blog.schemas";
import { getPost, listPosts } from "./blog.api";

export const blogKeys = {
  all: ["posts"] as const,
  list: (search: BlogSearch) => [...blogKeys.all, "list", search] as const,
  detail: (slug: string) => [...blogKeys.all, "detail", slug] as const,
};

export const postsQueryOptions = (search: BlogSearch) => queryOptions({ queryKey: blogKeys.list(search), queryFn: () => listPosts(search) });
export const postQueryOptions = (slug: string) => queryOptions({ queryKey: blogKeys.detail(slug), queryFn: () => getPost(slug) });
