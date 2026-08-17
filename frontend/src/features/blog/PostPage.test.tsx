import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Post } from "./blog.schemas";
import { PostPage } from "./PostPage";
import { blogKeys } from "./blog.queries";

const post: Post = {
  id: 4,
  title: "Choosing a mechanical keyboard",
  slug: "choosing-a-mechanical-keyboard",
  excerpt: "A practical guide.",
  body: "Start by choosing a switch type.",
  image: "http://localhost:3000/uploads/posts/keyboard.jpg",
  date: "2025-04-26T14:19:00.000Z",
  modified: "2026-06-28T21:30:15.000Z",
  views: 12,
  categories: [{ id: 1, name: "Guides", slug: "guides" }],
};

describe("PostPage", () => {
  it("renders publication metadata, categories, image, and article content", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    queryClient.setQueryData(blogKeys.detail(post.slug), post);

    render(<QueryClientProvider client={queryClient}><PostPage slug={post.slug} /></QueryClientProvider>);

    expect(await screen.findByRole("heading", { name: post.title })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: post.title })).toHaveAttribute("src", post.image);
    expect(screen.getByText("Guides")).toBeInTheDocument();
    expect(screen.getByText("12 views")).toBeInTheDocument();
    expect(screen.getByText(post.body)).toBeInTheDocument();
  });
});
