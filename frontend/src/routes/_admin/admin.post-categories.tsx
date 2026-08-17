import { createFileRoute } from "@tanstack/react-router";
import { AdminTablePage } from "../../features/admin/management/AdminTablePage";
import { adminResources } from "../../features/admin/management/admin.resources";

export const Route = createFileRoute("/_admin/admin/post-categories")({ component: () => <AdminTablePage definition={adminResources.postCategories} /> });
