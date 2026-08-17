import { Link } from "@tanstack/react-router";
import { toAppError } from "../../lib/api/errors";
import { useOrder } from "./orders.queries";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeStyle: "short" });
const label = (value: string) => value.replaceAll("_", " ");
const paymentLabels: Record<string, string> = {
  cash_on_delivery: "Cash on delivery",
  card: "Card",
  simulated_cc: "Simulated card",
};
const paymentLabel = (value: string) => paymentLabels[value] ?? label(value);

export function OrderDetailPage({ orderId }: { orderId: number }) {
  const orderQuery = useOrder(orderId);
  if (orderQuery.isPending) return <div role="status" className="py-16 text-center">Loading order…</div>;
  if (orderQuery.isError) {
    const error = toAppError(orderQuery.error);
    if (error.status === 404) return <section className="card mx-auto max-w-xl border border-base-300 bg-base-100 shadow-sm"><div className="card-body items-center text-center"><h1 className="card-title text-3xl">Order not found</h1><p className="opacity-70">This order is unavailable.</p><Link to="/orders" className="btn btn-primary">Return to orders</Link></div></section>;
    return <div role="alert" className="alert alert-error">{error.message}</div>;
  }
  const order = orderQuery.data;
  return <section className="space-y-6"><header><Link to="/orders" className="link link-hover text-sm opacity-70">← All orders</Link><h1 className="mt-3 text-4xl font-black tracking-tight">Order #{order.id}</h1><p className="mt-2 opacity-70">Placed {date.format(new Date(order.createdAt))}</p><div className="mt-3 flex flex-wrap gap-2"><span className="badge badge-primary">Order: {label(order.orderStatus)}</span><span className="badge">Shipping: {label(order.shippingStatus)}</span></div></header><div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"><div className="space-y-4">{order.items.map((item) => <article key={item.id} className="card border border-base-300 bg-base-100 shadow-sm"><div className="card-body grid gap-4 sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:items-center"><figure className="grid aspect-square place-items-center overflow-hidden rounded-box bg-base-200 p-2">{item.image ? <img src={item.image} alt="" className="h-full w-full object-contain" /> : <span className="text-xs opacity-50">No image</span>}</figure><div><h2 className="font-bold">{item.name}</h2><p className="text-sm opacity-70">{item.quantity} × {currency.format(item.unitPrice)}</p></div><p className="font-bold">{currency.format(item.subtotal)}</p></div></article>)}</div><aside className="space-y-4"><div className="card border border-base-300 bg-base-100 shadow-sm"><div className="card-body"><h2 className="card-title">Shipping address</h2><address className="not-italic leading-7"><strong>{order.shippingName}</strong><br />{order.shippingAddress}<br />{order.shippingCity}, {order.shippingZipcode}<br />{order.shippingCountry}</address>{order.notes ? <p className="text-sm"><strong>Notes:</strong> {order.notes}</p> : null}</div></div><div className="card border border-base-300 bg-base-100 shadow-sm"><div className="card-body"><h2 className="card-title">Payment and total</h2><div className="flex justify-between"><span>Payment</span><span>{paymentLabel(order.paymentMethod)}</span></div><div className="flex justify-between border-t border-base-300 pt-3 text-lg font-bold"><span>Total</span><span>{currency.format(order.total)}</span></div></div></div></aside></div></section>;
}
