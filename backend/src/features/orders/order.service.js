import { AppError } from "../../http/errors.js";
import { getEffectivePrice } from "../../routes/api/common.js";

export function moneyToCents(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    throw new TypeError("Money value must be finite");
  }
  return Math.round(amount * 100);
}

export function centsToMoney(cents) {
  return Number((cents / 100).toFixed(2));
}

export function totalLines(lines) {
  return lines.reduce(
    (total, line) => total + line.unitPriceCents * line.quantity,
    0,
  );
}

function databaseFlagIsTrue(value) {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return value.length > 0 && value.some((byte) => byte !== 0);
  }
  if (typeof value === "string") {
    return value === "1" || value.toLowerCase() === "true";
  }
  return value === true || value === 1 || value === 1n;
}

function emptyCartError() {
  return new AppError({
    status: 400,
    code: "EMPTY_CART",
    message: "Cart is empty",
  });
}

function stockConflict() {
  return new AppError({
    status: 409,
    code: "INSUFFICIENT_STOCK",
    message: "Requested quantity is unavailable",
  });
}

function orderNotFound() {
  return new AppError({
    status: 404,
    code: "ORDER_NOT_FOUND",
    message: "Order not found",
  });
}

function serializeSummary(row) {
  return {
    id: Number(row.id),
    total: centsToMoney(moneyToCents(row.total)),
    paymentMethod: row.paymentMethod,
    orderStatus: row.orderStatus,
    shippingStatus: row.shippingStatus,
    createdAt: row.createdAt,
    itemCount: Number(row.itemCount),
  };
}

function serializeItem(row) {
  const quantity = Number(row.quantity);
  const unitPriceCents = moneyToCents(row.unitPrice);
  return {
    id: Number(row.id),
    productId: row.productId === null ? null : Number(row.productId),
    name: row.name || "Deleted product",
    image: row.image || "",
    quantity,
    unitPrice: centsToMoney(unitPriceCents),
    subtotal: centsToMoney(unitPriceCents * quantity),
  };
}

export function createOrderService({ repository }) {
  return {
    checkout({ userId, input }) {
      return repository.withTransaction(async (transaction) => {
        const cart = await transaction.lockCartByUser(userId);
        if (!cart) throw emptyCartError();

        const cartItems = await transaction.lockCartItems(cart.id);
        if (cartItems.length === 0) throw emptyCartError();

        const lines = cartItems
          .map((row) => ({
            productId: Number(row.product_id),
            quantity: Number(row.quantity),
          }))
          .sort((left, right) => left.productId - right.productId);
        const lockedProducts = [];
        for (const line of lines) {
          lockedProducts.push(await transaction.lockProduct(line.productId));
        }

        const pricedLines = lines.map((line, index) => {
          const product = lockedProducts[index];
          const available = product
            && Number(product.product_status) === 1
            && databaseFlagIsTrue(product.product_stock)
            && Number(product.product_stock_qty) >= line.quantity;
          if (!available) throw stockConflict();

          return {
            ...line,
            name: product.product_name,
            image: product.product_img ?? "",
            unitPriceCents: moneyToCents(
              getEffectivePrice(
                product.product_price,
                product.product_sale_price,
              ),
            ),
          };
        });
        const subtotalCents = totalLines(pricedLines);
        const totalCents = subtotalCents;
        const orderId = await transaction.insertOrder({
          userId,
          total: centsToMoney(totalCents),
          shippingName: input.shippingName,
          shippingAddress: input.shippingAddress,
          shippingCity: input.shippingCity,
          shippingCountry: input.shippingCountry,
          shippingZipcode: input.shippingZipcode,
          paymentMethod: input.paymentMethod,
          shippingCost: 0,
          taxAmount: 0,
          discountAmount: 0,
          notes: input.notes,
        });
        const orderItems = pricedLines.map((line) => ({
          productId: line.productId,
          name: line.name,
          image: line.image,
          quantity: line.quantity,
          unitPrice: centsToMoney(line.unitPriceCents),
        }));
        await transaction.insertOrderItems(orderId, orderItems);

        for (const line of pricedLines) {
          if (!await transaction.decrementProduct(line.productId, line.quantity)) {
            throw stockConflict();
          }
        }
        await transaction.deleteCart(cart.id);

        return {
          orderId,
          subtotal: centsToMoney(subtotalCents),
          total: centsToMoney(totalCents),
          itemCount: pricedLines.length,
        };
      });
    },

    async listOrders(userId) {
      return (await repository.listOrders(userId)).map(serializeSummary);
    },

    async getOrder(userId, orderId) {
      const order = await repository.findOrderById(userId, orderId);
      if (!order) throw orderNotFound();
      const items = (await repository.listOrderItems(orderId)).map(serializeItem);
      return {
        ...serializeSummary({ ...order, itemCount: items.length }),
        shippingName: order.shippingName,
        shippingAddress: order.shippingAddress,
        shippingCity: order.shippingCity,
        shippingCountry: order.shippingCountry,
        shippingZipcode: order.shippingZipcode,
        notes: order.notes,
        items,
      };
    },
  };
}
