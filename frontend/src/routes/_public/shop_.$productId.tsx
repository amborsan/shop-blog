import { createFileRoute } from "@tanstack/react-router";
import { ProductDetailPage } from "../../features/products/ProductDetailPage";

export const Route = createFileRoute("/_public/shop_/$productId")({
  component: ProductRoute,
});

function ProductRoute() {
  const { productId } = Route.useParams();
  const parsedProductId = Number.parseInt(productId, 10);

  if (!Number.isFinite(parsedProductId) || parsedProductId <= 0) {
    return <div role="alert" className="alert alert-error">Invalid product identifier.</div>;
  }

  return <ProductDetailPage productId={parsedProductId} />;
}
