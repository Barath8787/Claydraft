import express from "express";
import { roleBasedAccess, verifyToken } from "../helper/userAuth.js";
import {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controller/categoryController.js";

const router = express.Router();

// Public route to list all active categories
router.route("/categories").get(getAllCategories);

// Admin route to create a category
router
  .route("/admin/category")
  .post(verifyToken, roleBasedAccess("admin"), createCategory);

// Admin routes to update or delete a category
router
  .route("/admin/category/:id")
  .put(verifyToken, roleBasedAccess("admin"), updateCategory)
  .delete(verifyToken, roleBasedAccess("admin"), deleteCategory);

export default router;
