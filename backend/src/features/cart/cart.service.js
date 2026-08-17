import { AppError } from "../../http/errors.js";
import { getEffectivePrice } from "../../routes/api/common.js";

function moneyToCents(value) {
  return Math.round(Number(value) * 100);
}

export function centsToMoney(cents) {
  return Number((cents / 100).toFixed(2));
}

export function mergeLines({ guest, customer, stock }) {
  const totals = new Map();
  for (const line of [...customer, ...guest]) {
    totals.set(line.productId, (totals.get(line.productId) ?? 0) + line.quantity);
  }

  return [...totals.entries()]
    .sort(([left], [right]) => left - right)
    .flatMap(([productId, quantity]) => {
      const available = Math.max(0, Number(stock.get(productId) ?? 0));
      return available > 0
        ? [{ productId, quantity: Math.min(quantity, available) }]
        : [];
    });
}

function emptyCart() {
  return {
    id: null,
    items: [],
    summary: { itemCount: 0, quantity: 0, subtotal: 0 },
  };
}

function serializeCart(cart, rows) {
  let subtotalCents = 0;
  let quantity = 0;
  const items = rows.map((row) => {
    const lineQuantity = Number(row.quantity);
    const unitPriceCents = moneyToCents(
      getEffectivePrice(row.product_price, row.product_sale_price),
    );
    const lineSubtotalCents = unitPriceCents * lineQuantity;
    quantity += lineQuantity;
    subtotalCents += lineSubtotalCents;

    return {
      id: Number(row.cart_item_id),
      productId: Number(row.product_id),
      name: row.product_name,
      image: row.product_img,
      quantity: lineQuantity,
      stock: Number(row.product_stock_qty),
      unitPrice: centsToMoney(unitPriceCents),
      subtotal: centsToMoney(lineSubtotalCents),
    };
  });

  return {
    id: Number(cart.id),
    items,
    summary: {
      itemCount: items.length,
      quantity,
      subtotal: centsToMoney(subtotalCents),
    },
  };
}

function stockConflict() {
  return new AppError({
    status: 409,
    code: "INSUFFICIENT_STOCK",
    message: "Requested quantity is unavailable",
  });
}

function itemNotFound() {
  return new AppError({
    status: 404,
    code: "CART_ITEM_NOT_FOUND",
    message: "Cart item not found",
  });
}

export function createCartService({ repository }) {
  async function getCart(owner) {
    const cart = await repository.findCart(owner);
    if (!cart) return emptyCart();
    return serializeCart(cart, await repository.listItems(cart.id));
  }

  return {
    getCart,

    async addItem(owner, { productId, quantity }) {
      if (!await repository.addItem(owner, productId, quantity)) {
        throw stockConflict();
      }
      return getCart(owner);
    },

    async updateItem(owner, { itemId, quantity }) {
      const cart = await repository.findCart(owner);
      if (!cart) throw itemNotFound();
      const item = await repository.findItemById(cart.id, itemId);
      if (!item) throw itemNotFound();
      if (!await repository.findAvailableProduct(Number(item.product_id), quantity)) {
        throw stockConflict();
      }

      await repository.upsertItem(cart.id, Number(item.product_id), quantity);
      return getCart(owner);
    },

    async removeItem(owner, { itemId }) {
      const cart = await repository.findCart(owner);
      if (!cart || !await repository.findItemById(cart.id, itemId)) {
        throw itemNotFound();
      }
      await repository.deleteItem(cart.id, itemId);
      return getCart(owner);
    },

    async clearCart(owner) {
      const cart = await repository.findCart(owner);
      if (!cart) return emptyCart();
      await repository.clearItems(cart.id);
      return getCart(owner);
    },

    mergeGuestCart(input) {
      return repository.mergeGuestCart(input);
    },
  };
}
