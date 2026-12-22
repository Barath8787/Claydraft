import express from "express";
import { roleBasedAccess, verifyToken } from "../helper/userAuth.js";
import { getDashboardStats } from "../controller/adminController.js";

const router = express.Router();

// Admin dashboard analytics summary
router
  .route("/admin/dashboard/stats")
  .get(verifyToken, roleBasedAccess("admin"), getDashboardStats);

export default router;
