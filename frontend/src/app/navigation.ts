export interface NavigationItem {
  label: string;
  to: string;
}

export interface NavigationSection {
  label: string;
  items: readonly NavigationItem[];
}

export const publicNavigation = [
  { label: "Home", to: "/" },
  { label: "Shop", to: "/shop" },
  { label: "Brands", to: "/brands" },
  { label: "Categories", to: "/categories" },
  { label: "Blog", to: "/blog" },
  { label: "Cart", to: "/cart" },
] as const satisfies readonly NavigationItem[];

export const adminNavigation = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", to: "/admin" }],
  },
  {
    label: "Shop",
    items: [
      { label: "Products", to: "/admin/products" },
      { label: "Categories", to: "/admin/categories" },
      { label: "Brands", to: "/admin/brands" },
      { label: "Orders", to: "/admin/orders" },
    ],
  },
  {
    label: "Content",
    items: [
      { label: "Posts", to: "/admin/posts" },
      { label: "Post categories", to: "/admin/post-categories" },
    ],
  },
  {
    label: "People",
    items: [{ label: "Users", to: "/admin/users" }],
  },
] as const satisfies readonly NavigationSection[];
