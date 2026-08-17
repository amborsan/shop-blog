import { createFileRoute } from "@tanstack/react-router";
import { BlogPage } from "../../features/blog/BlogPage";
import { blogSearchSchema } from "../../features/blog/blog.schemas";
import type { BlogSearch } from "../../features/blog/blog.schemas";

export const Route = createFileRoute("/_public/blog")({
  validateSearch: (search) => blogSearchSchema.parse(search),
  component: BlogRoute,
});

function BlogRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  function updateSearch(next: BlogSearch) { void navigate({ search: next }); }
  return <BlogPage search={search} onSearchChange={updateSearch} />;
}
