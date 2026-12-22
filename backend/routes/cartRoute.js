import express from "express";
import { verifyToken } from "../helper/userAuth.js";
import {
  getCart,
  addCartItem,
  updateCartItemQuantity,
  removeCartItem,
  clearCart,
} from "../controller/cartController.js";

const router = express.Router();

// Get cart or clear all items for logged-in user
router
  .route("/cart")
  .get(verifyToken, getCart)
  .delete(verifyToken, clearCart);

// Add item to cart
router.route("/cart/items").post(verifyToken, addCartItem);

// Update quantity or remove a specific item from cart
router
  .route("/cart/items/:productId")
  .put(verifyToken, updateCartItemQuantity)
  .delete(verifyToken, removeCartItem);

export default router;
