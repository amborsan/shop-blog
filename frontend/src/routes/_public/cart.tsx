import { createFileRoute } from "@tanstack/react-router";
import { CartPage } from "../../features/cart/CartPage";

export const Route = createFileRoute("/_public/cart")({ component: CartPage });
