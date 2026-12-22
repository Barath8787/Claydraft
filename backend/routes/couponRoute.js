import express from "express";
import { roleBasedAccess, verifyToken } from "../helper/userAuth.js";
import {
  getPublicCoupons,
  getMyCoupons,
  applyCoupon,
  sendCouponToUsers,
  getAllCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
} from "../controller/couponController.js";

const router = express.Router();

// Public route to list active public coupons for offers/checkout UI
router.route("/coupons").get(getPublicCoupons);

// Authenticated user route to view coupons available to their account (assigned + public)
router.route("/coupons/my").get(verifyToken, getMyCoupons);

// Authenticated user route to validate and calculate a coupon discount
router.route("/coupon/apply").post(verifyToken, applyCoupon);

// Admin route to list all coupons
router
  .route("/admin/coupons")
  .get(verifyToken, roleBasedAccess("admin"), getAllCoupons);

// Admin route to create a coupon
router
  .route("/admin/coupon")
  .post(verifyToken, roleBasedAccess("admin"), createCoupon);

// Admin route to assign and/or email a coupon to customers
router
  .route("/admin/coupon/:id/send")
  .post(verifyToken, roleBasedAccess("admin"), sendCouponToUsers);

// Admin routes to update or delete a coupon
router
  .route("/admin/coupon/:id")
  .put(verifyToken, roleBasedAccess("admin"), updateCoupon)
  .delete(verifyToken, roleBasedAccess("admin"), deleteCoupon);

export default router;
