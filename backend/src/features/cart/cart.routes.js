import express from "express";
import { parseInput } from "../../http/validation.js";
import {
  addCartItemInput,
  cartItemParams,
  updateCartItemInput,
} from "./cart.schemas.js";

export function createCartRouter({ cartService, ownerFromRequest }) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    const data = await cartService.getCart(ownerFromRequest(req));
    res.json({ data });
  });

  router.post("/items", async (req, res) => {
    const input = parseInput(addCartItemInput, req.body);
    const data = await cartService.addItem(ownerFromRequest(req), input);
    res.status(201).json({ data });
  });

  router.patch("/items/:itemId", async (req, res) => {
    const { itemId } = parseInput(cartItemParams, req.params);
    const input = parseInput(updateCartItemInput, req.body);
    const data = await cartService.updateItem(ownerFromRequest(req), {
      itemId,
      ...input,
    });
    res.json({ data });
  });

  router.delete("/items/:itemId", async (req, res) => {
    const { itemId } = parseInput(cartItemParams, req.params);
    const data = await cartService.removeItem(ownerFromRequest(req), { itemId });
    res.json({ data });
  });

  router.delete("/", async (req, res) => {
    const data = await cartService.clearCart(ownerFromRequest(req));
    res.json({ data });
  });

  return router;
}
