function createTransaction(connection) {
  return {
    async lockCartByUser(userId) {
      const [rows] = await connection.query(
        `SELECT cart_id AS id
         FROM carts
         WHERE user_id = ?
         LIMIT 1
         FOR UPDATE`,
        [userId],
      );
      return rows[0] ? { id: Number(rows[0].id) } : null;
    },

    async lockCartItems(cartId) {
      const [rows] = await connection.query(
        `SELECT cart_item_id, product_id, quantity
         FROM cart_items
         WHERE cart_id = ?
         ORDER BY product_id ASC
         FOR UPDATE`,
        [cartId],
      );
      return rows;
    },

    async lockProduct(productId) {
      const [rows] = await connection.query(
        `SELECT product_id, product_name, product_img, product_status,
                product_stock, product_stock_qty, product_price, product_sale_price
         FROM products
         WHERE product_id = ?
         FOR UPDATE`,
        [productId],
      );
      return rows[0] ?? null;
    },

    async insertOrder(input) {
      const [result] = await connection.query(
        `INSERT INTO orders (
           uid, order_total, shipping_name, shipping_address, shipping_city,
           shipping_country, shipping_zipcode, payment_method, order_status,
           created, modified, shipping_status, tracking_number, shipping_method,
           shipping_cost, tax_amount, discount_amount, notes, coupon_id
         ) VALUES (
           ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NOW(), NOW(), 'pending', NULL,
           NULL, ?, ?, ?, ?, NULL
         )`,
        [
          input.userId,
          input.total,
          input.shippingName,
          input.shippingAddress,
          input.shippingCity,
          input.shippingCountry,
          input.shippingZipcode,
          input.paymentMethod,
          input.shippingCost,
          input.taxAmount,
          input.discountAmount,
          input.notes ?? null,
        ],
      );
      return Number(result.insertId);
    },

    async insertOrderItems(orderId, items) {
      const placeholders = items.map(() => "(?, ?, ?, ?, ?, ?, NOW())").join(", ");
      const values = items.flatMap((item) => [
        orderId,
        item.productId,
        item.name,
        item.image,
        item.quantity,
        item.unitPrice,
      ]);
      await connection.query(
        `INSERT INTO order_items (
           order_id, product_id, product_name, product_image, quantity, price, created
         )
         VALUES ${placeholders}`,
        values,
      );
    },

    async decrementProduct(productId, quantity) {
      const [result] = await connection.query(
        `UPDATE products
         SET product_stock_qty = product_stock_qty - ?
         WHERE product_id = ?
           AND product_status = 1
           AND product_stock = b'1'
           AND product_stock_qty >= ?`,
        [quantity, productId, quantity],
      );
      return result.affectedRows === 1;
    },

    async deleteCart(cartId) {
      await connection.query("DELETE FROM carts WHERE cart_id = ?", [cartId]);
    },
  };
}

export function createOrderRepository({ pool }) {
  return {
    async withTransaction(work) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const result = await work(createTransaction(connection));
        await connection.commit();
        return result;
      } catch (error) {
        try {
          await connection.rollback();
        } catch {
          // Preserve the original transaction failure.
        }
        throw error;
      } finally {
        connection.release();
      }
    },

    async listOrders(userId) {
      const [rows] = await pool.query(
        `SELECT
           o.id,
           o.order_total AS total,
           o.payment_method AS paymentMethod,
           o.order_status AS orderStatus,
           o.shipping_status AS shippingStatus,
           o.created AS createdAt,
           (SELECT COUNT(*) FROM order_items AS counted
            WHERE counted.order_id = o.id) AS itemCount
         FROM orders AS o
         WHERE o.uid = ?
         ORDER BY o.id DESC`,
        [userId],
      );
      return rows;
    },

    async findOrderById(userId, orderId) {
      const [rows] = await pool.query(
        `SELECT
           o.id,
           o.order_total AS total,
           o.payment_method AS paymentMethod,
           o.order_status AS orderStatus,
           o.shipping_status AS shippingStatus,
           o.created AS createdAt,
           o.shipping_name AS shippingName,
           o.shipping_address AS shippingAddress,
           o.shipping_city AS shippingCity,
           o.shipping_country AS shippingCountry,
           o.shipping_zipcode AS shippingZipcode,
           o.notes
         FROM orders AS o
         WHERE o.id = ? AND o.uid = ?
         LIMIT 1`,
        [orderId, userId],
      );
      return rows[0] ?? null;
    },

    async listOrderItems(orderId) {
      const [rows] = await pool.query(
        `SELECT
           oi.id,
           oi.product_id AS productId,
           oi.quantity,
           oi.price AS unitPrice,
           oi.product_name AS name,
           oi.product_image AS image
         FROM order_items AS oi
         WHERE oi.order_id = ?
         ORDER BY oi.id ASC`,
        [orderId],
      );
      return rows;
    },
  };
}
