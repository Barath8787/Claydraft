import express from "express";
import { roleBasedAccess, verifyToken } from "../helper/userAuth.js";
import {
  createNeworder,
  getAllOrderByAdmin,
  getAllOrders,
  getOrderDetails,
  DeleteOrderByAdmin,
  updateByAdmin,
  cancelOrder,
  requestOrderReturn,
  updateReturnStatus,
} from "../controller/orderController.js";

const router = express.Router();

// Authenticated customer order routes
router.route("/new/order").post(verifyToken, createNeworder);
router.route("/order/:id").get(verifyToken, getOrderDetails);
router.route("/orders/user").get(verifyToken, getAllOrders);
router.route("/order/:id/cancel").put(verifyToken, cancelOrder);
router.route("/order/:id/return").post(verifyToken, requestOrderReturn);

// Admin order management routes
router
  .route("/admin/orders")
  .get(verifyToken, roleBasedAccess("admin"), getAllOrderByAdmin);
router
  .route("/admin/order/:id")
  .delete(verifyToken, roleBasedAccess("admin"), DeleteOrderByAdmin)
  .put(verifyToken, roleBasedAccess("admin"), updateByAdmin);
router
  .route("/admin/order/:id/return")
  .put(verifyToken, roleBasedAccess("admin"), updateReturnStatus);

export default router;
