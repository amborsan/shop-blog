import { createFileRoute } from "@tanstack/react-router";
import { BrandsPage } from "../../features/catalog/BrandsPage";

export const Route = createFileRoute("/_public/brands")({ component: BrandsPage });
