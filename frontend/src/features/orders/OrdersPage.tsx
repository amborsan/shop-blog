import { Link } from "@tanstack/react-router";
import { toAppError } from "../../lib/api/errors";
import { useOrders } from "./orders.queries";

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });
const label = (value: string) => value.replaceAll("_", " ");

export function OrdersPage() {
  const ordersQuery = useOrders();
  if (ordersQuery.isPending) return <div role="status" className="py-16 text-center">Loading orders…</div>;
  if (ordersQuery.isError) return <div role="alert" className="alert alert-error">{toAppError(ordersQuery.error).message}</div>;
  return <section className="space-y-6"><header><p className="text-sm font-semibold uppercase tracking-widest text-primary">Account</p><h1 className="mt-2 text-4xl font-black tracking-tight">Your orders</h1></header>{ordersQuery.data.length === 0 ? <div className="card border border-base-300 bg-base-100 shadow-sm"><div className="card-body items-center text-center"><h2 className="card-title">No orders yet</h2><Link to="/shop" search={{ page: 1, limit: 12 }} className="btn btn-primary">Browse products</Link></div></div> : <div className="grid gap-4">{ordersQuery.data.map((order) => <article key={order.id} className="card border border-base-300 bg-base-100 shadow-sm"><div className="card-body gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="card-title">Order #{order.id}</h2><p className="text-sm opacity-70">{date.format(new Date(order.createdAt))} · {order.itemCount} {order.itemCount === 1 ? "item" : "items"}</p><div className="mt-2 flex flex-wrap gap-2"><span className="badge">Order: {label(order.orderStatus)}</span><span className="badge">Shipping: {label(order.shippingStatus)}</span></div></div><div className="flex items-center gap-4"><span className="text-xl font-bold">{currency.format(order.total)}</span><Link to="/orders/$orderId" params={{ orderId: String(order.id) }} className="btn btn-primary btn-sm">View order</Link></div></div></article>)}</div>}</section>;
}
