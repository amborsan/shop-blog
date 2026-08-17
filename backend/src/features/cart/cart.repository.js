function ownerSql(owner) {
  if (owner.type === "user") {
    return { clause: "user_id = ?", params: [owner.userId] };
  }
  return { clause: "guest_key = ?", params: [owner.guestKey] };
}

function mysqlBitIsTrue(value) {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return value.length > 0 && value.some((byte) => byte !== 0);
  }
  if (typeof value === "string") {
    return value === "1" || value.toLowerCase() === "true";
  }
  return value === true || value === 1 || value === 1n;
}

function combineLines({ guest, customer, stock }) {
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

async function findCart(executor, owner) {
  const { clause, params } = ownerSql(owner);
  const [rows] = await executor.query(
    `SELECT cart_id AS id FROM carts WHERE ${clause} LIMIT 1`,
    params,
  );
  return rows[0] ? { id: Number(rows[0].id) } : null;
}

async function createCart(executor, owner) {
  const values = owner.type === "user"
    ? [owner.userId, null]
    : [null, owner.guestKey];
  const [result] = await executor.query(
    `INSERT INTO carts (user_id, guest_key)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE cart_id = LAST_INSERT_ID(cart_id)`,
    values,
  );

  if (result.insertId) return { id: Number(result.insertId) };
  return findCart(executor, owner);
}

export function createCartRepository({ pool }) {
  return {
    findCart(owner) {
      return findCart(pool, owner);
    },

    createCart(owner) {
      return createCart(pool, owner);
    },

    async listItems(cartId) {
      const [rows] = await pool.query(
        `SELECT
           ci.cart_item_id,
           ci.product_id,
           ci.quantity,
           p.product_name,
           p.product_img,
           p.product_price,
           p.product_sale_price,
           p.product_stock_qty
         FROM cart_items AS ci
         INNER JOIN products AS p ON p.product_id = ci.product_id
         WHERE ci.cart_id = ?
         ORDER BY ci.cart_item_id ASC`,
        [cartId],
      );
      return rows;
    },

    async findItemByProduct(cartId, productId) {
      const [rows] = await pool.query(
        `SELECT cart_item_id, product_id, quantity
         FROM cart_items
         WHERE cart_id = ? AND product_id = ?
         LIMIT 1`,
        [cartId, productId],
      );
      return rows[0] ?? null;
    },

    async findItemById(cartId, itemId) {
      const [rows] = await pool.query(
        `SELECT cart_item_id, product_id, quantity
         FROM cart_items
         WHERE cart_id = ? AND cart_item_id = ?
         LIMIT 1`,
        [cartId, itemId],
      );
      return rows[0] ?? null;
    },

    async findAvailableProduct(productId, quantity) {
      const [rows] = await pool.query(
        `SELECT product_id, product_name, product_img, product_price,
                product_sale_price, product_stock_qty
         FROM products
         WHERE product_id = ?
           AND product_status = 1
           AND product_stock = b'1'
           AND product_stock_qty >= ?
         LIMIT 1`,
        [productId, quantity],
      );
      return rows[0] ?? null;
    },

    async upsertItem(cartId, productId, quantity) {
      await pool.query(
        `INSERT INTO cart_items (cart_id, product_id, quantity)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
        [cartId, productId, quantity],
      );
    },

    async deleteItem(cartId, itemId) {
      await pool.query(
        "DELETE FROM cart_items WHERE cart_id = ? AND cart_item_id = ?",
        [cartId, itemId],
      );
    },

    async clearItems(cartId) {
      await pool.query("DELETE FROM cart_items WHERE cart_id = ?", [cartId]);
    },

    async addItem(owner, productId, incrementBy) {
      const connection = await pool.getConnection();
      let finished = false;
      try {
        await connection.beginTransaction();
        const cart = await createCart(connection, owner);
        const [itemRows] = await connection.query(
          `SELECT cart_item_id, product_id, quantity
           FROM cart_items
           WHERE cart_id = ? AND product_id = ?
           LIMIT 1
           FOR UPDATE`,
          [cart.id, productId],
        );
        const desiredQuantity = Number(itemRows[0]?.quantity ?? 0) + incrementBy;
        const [productRows] = await connection.query(
          `SELECT product_id, product_stock_qty
           FROM products
           WHERE product_id = ?
             AND product_status = 1
             AND product_stock = b'1'
             AND product_stock_qty >= ?
           LIMIT 1
           FOR UPDATE`,
          [productId, desiredQuantity],
        );

        if (!productRows[0]) {
          await connection.rollback();
          finished = true;
          return false;
        }

        await connection.query(
          `INSERT INTO cart_items (cart_id, product_id, quantity)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
          [cart.id, productId, desiredQuantity],
        );
        await connection.commit();
        finished = true;
        return true;
      } catch (error) {
        if (!finished) {
          try {
            await connection.rollback();
          } catch {
            // Preserve the original transactional failure.
          }
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async mergeGuestCart({ guestKey, userId }) {
      if (!guestKey) return;

      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        const [resolvedCartRows] = await connection.query(
          `SELECT cart_id, user_id, guest_key
           FROM carts
           WHERE guest_key = ? OR user_id = ?`,
          [guestKey, userId],
        );
        const resolvedGuest = resolvedCartRows.find(
          (row) => row.guest_key === guestKey,
        );
        const resolvedUser = resolvedCartRows.find(
          (row) => Number(row.user_id) === userId,
        );

        if (!resolvedGuest) {
          await connection.commit();
          return;
        }

        const resolvedIds = [resolvedGuest, resolvedUser]
          .filter(Boolean)
          .map((cart) => Number(cart.cart_id))
          .sort((left, right) => left - right);
        const lockedCarts = [];
        for (const cartId of resolvedIds) {
          const [rows] = await connection.query(
            `SELECT cart_id, user_id, guest_key
             FROM carts
             WHERE cart_id = ?
             FOR UPDATE`,
            [cartId],
          );
          if (rows[0]) lockedCarts.push(rows[0]);
        }

        const guestCart = lockedCarts.find((row) => row.guest_key === guestKey);
        let userCart = lockedCarts.find((row) => Number(row.user_id) === userId);
        if (!guestCart) {
          await connection.commit();
          return;
        }

        if (!userCart) {
          const created = await createCart(connection, { type: "user", userId });
          const [rows] = await connection.query(
            `SELECT cart_id, user_id, guest_key
             FROM carts
             WHERE cart_id = ?
             FOR UPDATE`,
            [created.id],
          );
          userCart = rows[0] ?? {
            cart_id: created.id,
            user_id: userId,
            guest_key: null,
          };
        }

        const guestCartId = Number(guestCart.cart_id);
        const userCartId = Number(userCart.cart_id);
        const lockedCartIds = [guestCartId, userCartId]
          .sort((left, right) => left - right);
        const placeholders = lockedCartIds.map(() => "?").join(", ");
        const [lineRows] = await connection.query(
          `SELECT cart_id, product_id, quantity
           FROM cart_items
           WHERE cart_id IN (${placeholders})
           ORDER BY cart_id ASC, product_id ASC
           FOR UPDATE`,
          lockedCartIds,
        );
        const productIds = [...new Set(lineRows.map((row) => Number(row.product_id)))]
          .sort((left, right) => left - right);
        const stock = new Map();

        if (productIds.length > 0) {
          const productPlaceholders = productIds.map(() => "?").join(", ");
          const [productRows] = await connection.query(
            `SELECT product_id, product_status, product_stock, product_stock_qty
             FROM products
             WHERE product_id IN (${productPlaceholders})
             ORDER BY product_id ASC
             FOR UPDATE`,
            productIds,
          );
          for (const row of productRows) {
            const available = mysqlBitIsTrue(row.product_status)
              && mysqlBitIsTrue(row.product_stock)
              ? Number(row.product_stock_qty)
              : 0;
            stock.set(Number(row.product_id), available);
          }
        }

        const guest = lineRows
          .filter((row) => Number(row.cart_id) === guestCartId)
          .map((row) => ({
            productId: Number(row.product_id),
            quantity: Number(row.quantity),
          }));
        const customer = lineRows
          .filter((row) => Number(row.cart_id) === userCartId)
          .map((row) => ({
            productId: Number(row.product_id),
            quantity: Number(row.quantity),
          }));
        const merged = combineLines({ guest, customer, stock });
        const mergedByProduct = new Map(
          merged.map((line) => [line.productId, line.quantity]),
        );

        for (const productId of productIds) {
          const quantity = mergedByProduct.get(productId);
          if (quantity) {
            await connection.query(
              `INSERT INTO cart_items (cart_id, product_id, quantity)
               VALUES (?, ?, ?)
               ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)`,
              [userCartId, productId, quantity],
            );
          } else {
            await connection.query(
              "DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?",
              [userCartId, productId],
            );
          }
        }

        await connection.query(
          "DELETE FROM carts WHERE cart_id = ? AND guest_key = ?",
          [guestCartId, guestKey],
        );
        await connection.commit();
      } catch (error) {
        try {
          await connection.rollback();
        } catch {
          // Preserve the original transactional failure.
        }
        throw error;
      } finally {
        connection.release();
      }
    },
  };
}
