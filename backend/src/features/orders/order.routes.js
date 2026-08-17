import express from "express";
import { parseInput } from "../../http/validation.js";
import { requireAuthenticated } from "../../middleware/auth.js";
import { checkoutInput, orderParams } from "./order.schemas.js";

export function createOrderRouter({ orderService }) {
  const router = express.Router();

  router.post("/checkout", requireAuthenticated, async (req, res) => {
    const input = parseInput(checkoutInput, req.body);
    const data = await orderService.checkout({
      userId: req.session.auth.userId,
      input,
    });
    res.status(201).json({ data });
  });

  router.get("/orders", requireAuthenticated, async (req, res) => {
    const data = await orderService.listOrders(req.session.auth.userId);
    res.json({ data });
  });

  router.get("/orders/:orderId", requireAuthenticated, async (req, res) => {
    const { orderId } = parseInput(orderParams, req.params);
    const data = await orderService.getOrder(req.session.auth.userId, orderId);
    res.json({ data });
  });

  return router;
}
