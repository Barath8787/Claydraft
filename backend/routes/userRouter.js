import express from "express";
import {
  registerUser,
  loginUser,
  logoutUser,
  forgetPassword,
  resetPassword,
  getUserDetails,
  updateUserPassword,
  updateUserProfile,
  getAllUsers,
  getSingleUser,
  updateUserRole,
  deleteUser,
  deleteMyAccount,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} from "../controller/userController.js";
import { roleBasedAccess, verifyToken } from "../helper/userAuth.js";

const router = express.Router();
router.route("/register").post(registerUser);
router.route("/login").post(loginUser);

// Use POST for logout so browsers/prefetchers cannot accidentally log users out
router.route("/logout").post(logoutUser);
router.route("/password/forget").post(forgetPassword);
router.route("/password/reset/:token").post(resetPassword);
router.route("/getUserDetails").get(verifyToken, getUserDetails);
router.route("/updateUserPassword").put(verifyToken, updateUserPassword);
router.route("/Profile/update").put(verifyToken, updateUserProfile);
// Allow logged-in user to delete their own account
router.route("/me").delete(verifyToken, deleteMyAccount);

// Saved shipping address routes for logged-in user
router
  .route("/addresses")
  .get(verifyToken, getAddresses)
  .post(verifyToken, addAddress);
router
  .route("/addresses/:id")
  .put(verifyToken, updateAddress)
  .delete(verifyToken, deleteAddress);
router.route("/addresses/:id/default").patch(verifyToken, setDefaultAddress);

router
  .route("/admin/getAllUsers")
  .get(verifyToken, roleBasedAccess("admin"), getAllUsers);
router
  .route("/admin/getSingleUsers/:id")
  .get(verifyToken, roleBasedAccess("admin"), getSingleUser)
  .put(verifyToken, roleBasedAccess("admin"), updateUserRole)
  .delete(verifyToken, roleBasedAccess("admin"), deleteUser);
export default router;
