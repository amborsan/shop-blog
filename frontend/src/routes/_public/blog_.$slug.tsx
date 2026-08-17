import { createFileRoute } from "@tanstack/react-router";
import { PostPage } from "../../features/blog/PostPage";

export const Route = createFileRoute("/_public/blog_/$slug")({ component: PostRoute });

function PostRoute() {
  const { slug } = Route.useParams();
  return <PostPage slug={slug} />;
}
