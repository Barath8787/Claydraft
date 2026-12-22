import express from "express";
import { verifyToken } from "../helper/userAuth.js";
import {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} from "../controller/wishlistController.js";

const router = express.Router();

// Get all wishlist items for logged-in user
router.route("/wishlist").get(verifyToken, getWishlist);

// Add or remove a product from logged-in user's wishlist
router
  .route("/wishlist/:productId")
  .post(verifyToken, addToWishlist)
  .delete(verifyToken, removeFromWishlist);

export default router;
