import { createFileRoute } from "@tanstack/react-router";
import { CategoriesPage } from "../../features/catalog/CategoriesPage";

export const Route = createFileRoute("/_public/categories")({ component: CategoriesPage });
