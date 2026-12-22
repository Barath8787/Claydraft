import User from "../models/userModel.js";
import Cart from "../models/cartModel.js";
import Coupon from "../models/couponModel.js";
import ErrorHandler from "../helper/errorHandler.js";
import {
  generateToken,
  getAuthCookieOptions,
} from "../helper/jwtToken.js";
import crypto from "crypto";
import { sendEmail } from "../helper/sendMailer.js";
import {
  buildEmailLayout,
  escapeHtml,
  normalizeEmail,
  readTrimmedString,
} from "../helper/utils.js";

const VALID_ROLES = new Set(["user", "admin"]);
const MAX_ADDRESSES = 20;
const ADDRESS_FIELDS = [
  "fullName",
  "address",
  "city",
  "state",
  "pincode",
  "phoneNo",
];

// Remove orphan records tied to a deleted user account (cart and private coupon assignments)
const cleanupDeletedUserData = async (userId) => {
  await Promise.all([
    Cart.deleteOne({ user: userId }),
    Coupon.updateMany(
      { allowedUsers: userId },
      { $pull: { allowedUsers: userId } },
    ),
  ]);
};

// Build escaped HTML password reset email using the shared layout
const buildPasswordResetEmailHtml = (resetUrl) => {
  const safeUrl = escapeHtml(resetUrl);
  const bodyHtml = `
    <p style="margin-top:0;font-size:16px;">Hello,</p>
    <p style="font-size:15px;line-height:24px;">We received a request to reset your password. Click the button below to choose a new password (valid for 10 minutes).</p>
    <div style="text-align:center;margin:28px 0;">
      <a href="${safeUrl}" style="background:#2563eb;color:#ffffff;padding:14px 30px;text-decoration:none;font-size:15px;font-weight:bold;border-radius:8px;display:inline-block;">Reset Password</a>
    </div>
    <p style="font-size:13px;color:#6b7280;margin-bottom:8px;">Or copy and paste this link into your browser:</p>
    <p style="background:#f3f4f6;padding:12px;border-radius:8px;word-break:break-all;font-size:13px;color:#2563eb;margin-top:0;">${safeUrl}</p>
    <p style="font-size:14px;color:#6b7280;margin-bottom:0;">If you did not request a password reset, you can safely ignore this email.</p>`;

  return buildEmailLayout({
    title: "Password Reset",
    subtitle: "Your account security is important to us.",
    bodyHtml,
  });
};

// Validate and normalize address fields so non-primitive values never become "[object Object]"
const buildAddressUpdate = (body) => {
  const update = {};
  for (const field of ADDRESS_FIELDS) {
    if (body[field] === undefined) {
      continue;
    }
    const clean = readTrimmedString(body[field]);
    if (clean === null) {
      throw new ErrorHandler(`${field} must be a valid text value`, 400);
    }
    update[field] = clean;
  }
  return update;
};

// Clear the default flag on all addresses of a user
const clearDefaultAddressFlag = (user) => {
  user.addresses.forEach((entry) => {
    entry.isDefault = false;
  });
};

// Load a user and find one of their saved addresses by ID
const findUserWithAddress = async (userId, addressId) => {
  const user = await User.findById(userId);
  const address = user?.addresses.id(addressId);
  if (!user || !address) {
    throw new ErrorHandler("Address not found", 404);
  }
  return { user, address };
};

// user registration
export const registerUser = async (req, res, next) => {
  try {
    const name = readTrimmedString(req.body.name);
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;
    if (!name) {
      return next(new ErrorHandler("name cannot be empty", 400));
    }
    if (!email) {
      return next(new ErrorHandler("email cannot be empty", 400));
    }
    if (!password || typeof password !== "string") {
      return next(new ErrorHandler("password cannot be empty", 400));
    }
    const user = await User.create({ name, email, password });
    generateToken(user, 201, res);
  } catch (error) {
    next(error);
  }
};

// user login
export const loginUser = async (req, res, next) => {
  const email = normalizeEmail(req.body.email);
  const { password } = req.body;
  if (!email || !password || typeof password !== "string") {
    return next(new ErrorHandler("email or password cannot be empty", 400));
  }
  const user = await User.findOne({ email }).select("+password");
  if (!user || !(await user.comparePassword(password))) {
    return next(new ErrorHandler("invalid email or password", 401));
  }
  generateToken(user, 200, res);
};

// user logout
export const logoutUser = async (req, res, next) => {
  res.cookie(
    "token",
    null,
    getAuthCookieOptions({ expires: new Date(Date.now()) }),
  );
  res.status(200).json({ success: true, message: "Successfully logged out" });
};

// forget password (returns generic response to prevent email enumeration)
export const forgetPassword = async (req, res, next) => {
  const email = normalizeEmail(req.body.email);
  if (!email) {
    return next(new ErrorHandler("email cannot be empty", 400));
  }

  const genericMessage =
    "If an account with that email exists, a password reset link has been sent.";
  const user = await User.findOne({ email });
  if (!user) {
    return res.status(200).json({ success: true, message: genericMessage });
  }

  let resetToken;
  try {
    resetToken = user.getforgetpasswordToken();
    await user.save({ validateBeforeSave: false });
  } catch {
    return next(
      new ErrorHandler("could not generate reset token, please try again", 500),
    );
  }

  // Prefer trusted FRONTEND_URL env var to avoid host-header injection
  const configuredFrontend = (process.env.FRONTEND_URL || "")
    .split(",")[0]
    .trim()
    .replace(/\/+$/, "");
  const baseUrl = configuredFrontend || `${req.protocol}://${req.host}`;
  const resetUrl = `${baseUrl}/reset/${resetToken}`;
  const message = `Your password reset link is:\n\n${resetUrl}\n\nIf you have not requested this email, please ignore it.`;

  try {
    await sendEmail({
      email: user.email,
      subject: "Password Reset Request",
      message,
      html: buildPasswordResetEmailHtml(resetUrl),
    });
    res.status(200).json({ success: true, message: genericMessage });
  } catch {
    user.resetpasswordToken = undefined;
    user.resetpasswordExpire = undefined;
    await user.save({ validateBeforeSave: false });
    return next(
      new ErrorHandler("could not send email, please try again", 500),
    );
  }
};

// reset password (invalidates prior JWTs via passwordChangedAt pre-save hook)
export const resetPassword = async (req, res, next) => {
  const resetToken = readTrimmedString(req.params.token);
  if (!resetToken) {
    return next(new ErrorHandler("reset password token is required", 400));
  }

  const { password, confirmPassword } = req.body;
  if (!password || !confirmPassword || typeof password !== "string") {
    return next(
      new ErrorHandler("password and confirmPassword are required", 400),
    );
  }
  if (password !== confirmPassword) {
    return next(new ErrorHandler("password does not match", 400));
  }

  const resetPasswordToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");
  const user = await User.findOne({
    resetpasswordToken: resetPasswordToken,
    resetpasswordExpire: { $gt: Date.now() },
  });
  if (!user) {
    return next(
      new ErrorHandler(
        "reset password token is invalid or has been expired",
        400,
      ),
    );
  }

  user.password = password;
  user.resetpasswordToken = undefined;
  user.resetpasswordExpire = undefined;
  await user.save();
  generateToken(user, 200, res);
};

// get user details
export const getUserDetails = async (req, res, next) => {
  const user = await User.findById(req.user.id);
  res.status(200).json({ success: true, user });
};

// update user password (invalidates old JWTs and issues a fresh cookie)
export const updateUserPassword = async (req, res, next) => {
  const { oldPassword, newPassword, confirmPassword } = req.body;
  if (
    !oldPassword ||
    !newPassword ||
    !confirmPassword ||
    typeof newPassword !== "string"
  ) {
    return next(
      new ErrorHandler("Please provide old, new, and confirm passwords", 400),
    );
  }

  const user = await User.findById(req.user.id).select("+password");
  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }
  if (!(await user.comparePassword(oldPassword))) {
    return next(new ErrorHandler("old password is incorrect", 400));
  }
  if (oldPassword === newPassword) {
    return next(
      new ErrorHandler("new password must be different from old password", 400),
    );
  }
  if (newPassword !== confirmPassword) {
    return next(new ErrorHandler("new passwords do not match", 400));
  }

  user.password = newPassword;
  await user.save();
  generateToken(user, 200, res);
};

// update user profile
export const updateUserProfile = async (req, res, next) => {
  const update = {};
  if (req.body.name !== undefined) {
    const name = readTrimmedString(req.body.name);
    if (!name) {
      return next(new ErrorHandler("name cannot be empty", 400));
    }
    update.name = name;
  }
  if (req.body.email !== undefined) {
    const email = normalizeEmail(req.body.email);
    if (!email) {
      return next(new ErrorHandler("email cannot be empty", 400));
    }
    update.email = email;
  }

  const user = await User.findByIdAndUpdate(req.user.id, update, {
    new: true,
    runValidators: true,
  });
  res.status(200).json({
    success: true,
    message: "Profile updated successfully",
    user,
  });
};

// get all users (admin)
export const getAllUsers = async (req, res, next) => {
  const users = await User.find().sort("-createdAt");
  res.status(200).json({
    success: true,
    message: "All users fetched successfully",
    users,
  });
};

// get single user (admin)
export const getSingleUser = async (req, res, next) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }
  res.status(200).json({
    success: true,
    message: "User fetched successfully",
    user,
  });
};

// update user role (admin)
export const updateUserRole = async (req, res, next) => {
  const id = req.params.id;
  const role = readTrimmedString(req.body.role);
  if (!role || !VALID_ROLES.has(role)) {
    return next(
      new ErrorHandler("Invalid role. Allowed roles: user, admin", 400),
    );
  }
  if (id === req.user._id.toString() && role !== "admin") {
    return next(
      new ErrorHandler("You cannot remove your own admin role", 400),
    );
  }

  const user = await User.findByIdAndUpdate(
    id,
    { role },
    { new: true, runValidators: true },
  );
  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }
  res.status(200).json({
    success: true,
    message: "User role updated successfully",
    user,
  });
};

// delete user (admin)
export const deleteUser = async (req, res, next) => {
  const id = req.params.id;
  if (id === req.user._id.toString()) {
    return next(
      new ErrorHandler("Admins cannot delete their own account here", 400),
    );
  }
  const user = await User.findByIdAndDelete(id);
  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }
  await cleanupDeletedUserData(user._id);
  res.status(200).json({
    success: true,
    message: "User deleted successfully",
  });
};

// Delete the currently logged-in user's own account and clear auth cookie
export const deleteMyAccount = async (req, res, next) => {
  const user = await User.findByIdAndDelete(req.user._id);
  if (!user) {
    return next(new ErrorHandler("User not found", 404));
  }
  await cleanupDeletedUserData(user._id);
  res.cookie(
    "token",
    null,
    getAuthCookieOptions({ expires: new Date(Date.now()) }),
  );
  res.status(200).json({
    success: true,
    message: "Account deleted successfully",
  });
};

// Get all saved shipping addresses for the logged-in user
export const getAddresses = async (req, res, next) => {
  const user = await User.findById(req.user._id).select("addresses");
  res.status(200).json({ success: true, addresses: user.addresses });
};

// Add a new shipping address (enforces max address limit; auto-defaults first address)
export const addAddress = async (req, res, next) => {
  const user = await User.findById(req.user._id);
  if (user.addresses.length >= MAX_ADDRESSES) {
    return next(
      new ErrorHandler(`You can save at most ${MAX_ADDRESSES} addresses`, 400),
    );
  }

  const addressData = buildAddressUpdate(req.body);
  const shouldBeDefault =
    Boolean(req.body.isDefault) || user.addresses.length === 0;
  if (shouldBeDefault) {
    clearDefaultAddressFlag(user);
  }

  user.addresses.push({ ...addressData, isDefault: shouldBeDefault });
  await user.save({ validateModifiedOnly: true });

  res.status(201).json({
    success: true,
    message: "Address added successfully",
    addresses: user.addresses,
  });
};

// Update an existing saved address owned by the logged-in user
export const updateAddress = async (req, res, next) => {
  const { user, address } = await findUserWithAddress(
    req.user._id,
    req.params.id,
  );
  Object.assign(address, buildAddressUpdate(req.body));

  if (req.body.isDefault === true) {
    clearDefaultAddressFlag(user);
    address.isDefault = true;
  }

  await user.save({ validateModifiedOnly: true });
  res.status(200).json({
    success: true,
    message: "Address updated successfully",
    addresses: user.addresses,
  });
};

// Delete a saved address (and promote the first remaining one if default was deleted)
export const deleteAddress = async (req, res, next) => {
  const { user, address } = await findUserWithAddress(
    req.user._id,
    req.params.id,
  );
  const wasDefault = address.isDefault;
  address.deleteOne();

  if (wasDefault && user.addresses.length > 0) {
    user.addresses[0].isDefault = true;
  }

  await user.save({ validateModifiedOnly: true });
  res.status(200).json({
    success: true,
    message: "Address deleted successfully",
    addresses: user.addresses,
  });
};

// Set one of the logged-in user's saved addresses as the default
export const setDefaultAddress = async (req, res, next) => {
  const { user, address } = await findUserWithAddress(
    req.user._id,
    req.params.id,
  );
  clearDefaultAddressFlag(user);
  address.isDefault = true;
  await user.save({ validateModifiedOnly: true });

  res.status(200).json({
    success: true,
    message: "Default address updated successfully",
    addresses: user.addresses,
  });
};
