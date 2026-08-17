export interface AdminColumn {
  key: string;
  label: string;
  format?: "money" | "date" | "status";
}

export interface AdminEditField {
  key: string;
  label: string;
  type?: "text" | "number" | "textarea" | "select";
  nullable?: boolean;
  options?: ReadonlyArray<{ value: string; label: string }>;
}

export interface AdminResourceDefinition {
  resource: string;
  eyebrow: string;
  title: string;
  description: string;
  columns: AdminColumn[];
  fields: AdminEditField[];
}

const activeOptions = [
  { value: "1", label: "Active" },
  { value: "0", label: "Inactive" },
] as const;

export const adminResources = {
  products: {
    resource: "products", eyebrow: "Shop management", title: "Products",
    description: "Inspect and update catalog products, pricing, inventory, and placement.",
    columns: [
      { key: "id", label: "ID" }, { key: "name", label: "Product" },
      { key: "sku", label: "SKU" }, { key: "price", label: "Price", format: "money" },
      { key: "stock", label: "Stock" }, { key: "status", label: "Status", format: "status" },
      { key: "category", label: "Category" }, { key: "brand", label: "Brand" },
    ],
    fields: [
      { key: "name", label: "Name" }, { key: "sku", label: "SKU", nullable: true },
      { key: "price", label: "Price", type: "number" },
      { key: "salePrice", label: "Sale price", type: "number", nullable: true },
      { key: "stock", label: "Stock", type: "number" },
      { key: "status", label: "Status", type: "select", options: activeOptions },
      { key: "brandId", label: "Brand ID", type: "number" },
      { key: "categoryId", label: "Category ID", type: "number" },
      { key: "excerpt", label: "Short description", type: "textarea", nullable: true },
      { key: "description", label: "Description", type: "textarea" },
      { key: "image", label: "Image path", nullable: true },
    ],
  },
  categories: {
    resource: "categories", eyebrow: "Shop management", title: "Categories",
    description: "Inspect and update the product category hierarchy and presentation.",
    columns: [
      { key: "id", label: "ID" }, { key: "name", label: "Category" },
      { key: "slug", label: "Slug" }, { key: "parentId", label: "Parent ID" },
      { key: "status", label: "Status", format: "status" },
    ],
    fields: [
      { key: "name", label: "Name" }, { key: "slug", label: "Slug", nullable: true },
      { key: "parentId", label: "Parent ID", type: "number", nullable: true },
      { key: "description", label: "Description", type: "textarea", nullable: true },
      { key: "image", label: "Image path" },
      { key: "status", label: "Status", type: "select", options: activeOptions },
    ],
  },
  brands: {
    resource: "brands", eyebrow: "Shop management", title: "Brands",
    description: "Inspect and update brand identity, links, descriptions, and imagery.",
    columns: [
      { key: "id", label: "ID" }, { key: "name", label: "Brand" },
      { key: "slug", label: "Slug" }, { key: "website", label: "Website" },
      { key: "status", label: "Status", format: "status" },
    ],
    fields: [
      { key: "name", label: "Name" }, { key: "slug", label: "Slug", nullable: true },
      { key: "description", label: "Description", type: "textarea", nullable: true },
      { key: "website", label: "Website" }, { key: "image", label: "Logo path", nullable: true },
      { key: "status", label: "Status", type: "select", options: activeOptions },
    ],
  },
  orders: {
    resource: "orders", eyebrow: "Shop management", title: "Orders",
    description: "Review customer totals and update order and fulfillment states.",
    columns: [
      { key: "id", label: "Order" }, { key: "customer", label: "Customer" },
      { key: "total", label: "Total", format: "money" },
      { key: "orderStatus", label: "Order status", format: "status" },
      { key: "shippingStatus", label: "Shipping", format: "status" },
      { key: "createdAt", label: "Created", format: "date" },
    ],
    fields: [
      { key: "orderStatus", label: "Order status", type: "select", options: [
        { value: "pending", label: "Pending" }, { value: "processing", label: "Processing" },
        { value: "completed", label: "Completed" }, { value: "cancelled", label: "Cancelled" },
      ] },
      { key: "shippingStatus", label: "Shipping status", type: "select", options: [
        { value: "pending", label: "Pending" }, { value: "processing", label: "Processing" },
        { value: "shipped", label: "Shipped" }, { value: "delivered", label: "Delivered" },
      ] },
      { key: "trackingNumber", label: "Tracking number", nullable: true },
    ],
  },
  posts: {
    resource: "posts", eyebrow: "Content management", title: "Posts",
    description: "Inspect and update shop stories, publishing state, and content.",
    columns: [
      { key: "id", label: "ID" }, { key: "title", label: "Title" },
      { key: "slug", label: "Slug" }, { key: "status", label: "Status", format: "status" },
      { key: "views", label: "Views" }, { key: "updatedAt", label: "Updated", format: "date" },
    ],
    fields: [
      { key: "title", label: "Title" }, { key: "slug", label: "Slug" },
      { key: "status", label: "Status", type: "select", options: [
        { value: "draft", label: "Draft" }, { value: "published", label: "Published" },
      ] },
      { key: "excerpt", label: "Excerpt", type: "textarea", nullable: true },
      { key: "content", label: "Content", type: "textarea" },
      { key: "image", label: "Featured image", nullable: true },
    ],
  },
  postCategories: {
    resource: "post-categories", eyebrow: "Content management", title: "Post categories",
    description: "Inspect and update the categories used to organize blog posts.",
    columns: [
      { key: "id", label: "ID" }, { key: "name", label: "Category" },
      { key: "slug", label: "Slug" }, { key: "description", label: "Description" },
    ],
    fields: [
      { key: "name", label: "Name" }, { key: "slug", label: "Slug" },
      { key: "description", label: "Description", type: "textarea" },
      { key: "image", label: "Image path", nullable: true },
    ],
  },
  users: {
    resource: "users", eyebrow: "People", title: "Users",
    description: "Review accounts and update profile, state, and group membership.",
    columns: [
      { key: "id", label: "ID" }, { key: "username", label: "Username" },
      { key: "email", label: "Email" }, { key: "groupName", label: "Group" },
      { key: "state", label: "State", format: "status" },
      { key: "lastLogin", label: "Last login", format: "date" },
    ],
    fields: [
      { key: "firstName", label: "First name" }, { key: "lastName", label: "Last name" },
      { key: "state", label: "State", type: "select", options: activeOptions },
      { key: "groupId", label: "Group", type: "select", options: [
        { value: "1", label: "ADMIN" }, { value: "2", label: "SHOP-MANAGER" },
        { value: "3", label: "AUTHOR" }, { value: "4", label: "DEVELOPER" },
        { value: "5", label: "CUSTOMER" }, { value: "6", label: "USER" },
        { value: "7", label: "GUEST" }, { value: "8", label: "BOT" },
      ] },
      { key: "image", label: "Profile image", nullable: true },
    ],
  },
} as const satisfies Record<string, AdminResourceDefinition>;
