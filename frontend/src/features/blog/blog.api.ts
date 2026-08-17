import { http } from "../../lib/api/http";
import { postDetailResponseSchema, postListResponseSchema } from "./blog.schemas";
import type { BlogSearch } from "./blog.schemas";

export async function listPosts(search: BlogSearch) {
  const response = await http.get("/posts", { params: search });
  return postListResponseSchema.parse(response.data);
}

export async function getPost(slug: string) {
  const response = await http.get(`/posts/${encodeURIComponent(slug)}`);
  return postDetailResponseSchema.parse(response.data).data;
}
