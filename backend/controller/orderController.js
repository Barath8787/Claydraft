import Order from "../models/orderModel.js";
import HandleErorr from "../helper/errorHandler.js";
import Product from "../models/productmodel.js";
import {
  isValidPositiveInt,
  readTrimmedString,
  roundCurrency,
} from "../helper/utils.js";
import {
  calculateCouponDiscount,
  redeemCouponAtomic,
  releaseCouponUsage,
} from "./couponController.js";

// Allowed order status lifecycle transitions
const ALLOWED_STATUS_TRANSITIONS = {
  Processing: ["Shipped", "Cancelled"],
  Shipped: ["Delivered", "Cancelled"],
  Delivered: [],
  Cancelled: [],
};

// Allowed return request status lifecycle transitions
const ALLOWED_RETURN_TRANSITIONS = {
  Requested: ["Approved", "Rejected"],
  Approved: ["Completed"],
  Rejected: [],
  Completed: [],
};

// Calculate server-side tax and shipping charges from env configuration (defaults to 0 when unset)
const calculateOrderCharges = (taxableAmount) => {
  const taxRate = Math.max(0, Number(process.env.TAX_RATE) || 0);
  const shippingFee = Math.max(0, Number(process.env.SHIPPING_FEE) || 0);
  const freeThreshold = Math.max(
    0,
    Number(process.env.FREE_SHIPPING_THRESHOLD) || 0,
  );

  const taxPrice = roundCurrency((taxableAmount * taxRate) / 100);
  const qualifiesForFreeShipping =
    freeThreshold > 0 && taxableAmount >= freeThreshold;
  const shippingPrice = qualifiesForFreeShipping ? 0 : shippingFee;

  return { taxPrice, shippingPrice };
};

// Sanitize paymentInfo so clients cannot self-mark an order as Paid or verified
const sanitizeInitialPaymentInfo = (paymentInfo) => {
  const id = readTrimmedString(paymentInfo?.id);
  if (!id) {
    throw new HandleErorr("Valid payment info ID is required", 400);
  }
  const requestedStatus = readTrimmedString(paymentInfo?.status) || "Pending";
  return {
    id,
    status: requestedStatus === "COD" ? "COD" : "Pending",
    verified: false,
  };
};

// Restore product stock for a single item
const restoreQuantity = (id, quantity) =>
  Product.findByIdAndUpdate(id, { $inc: { stock: quantity } });

// Restore stock for all items in an order and optionally release its coupon usage
const restoreOrderInventory = async (order, { releaseCoupon = false } = {}) => {
  await Promise.all(
    order.orderItems.map((item) => restoreQuantity(item.product, item.quantity)),
  );
  if (releaseCoupon && order.coupon?.code && order.user) {
    await releaseCouponUsage(order.coupon.code, order.user);
  }
};

// Check whether a requester owns an order or is an admin (safe when user was deleted)
const canAccessOrder = (order, reqUser) => {
  const ownerId = order.user?._id?.toString() || order.user?.toString() || null;
  return (ownerId && ownerId === reqUser._id.toString()) || reqUser.role === "admin";
};

// CREATE NEW ORDER with idempotency check, server-side pricing, coupon redemption, and atomic stock deduction
export const createNeworder = async (req, res, next) => {
  const deductedStock = [];
  let redeemedCoupon = null;

  try {
    const { shippingAddress, orderItems, paymentInfo, couponCode } = req.body;
    const idempotencyKey =
      readTrimmedString(req.headers["idempotency-key"]) ||
      readTrimmedString(req.body.idempotencyKey) ||
      undefined;

    // Return existing order if the client retried the same idempotency key
    if (idempotencyKey) {
      const existingOrder = await Order.findOne({
        user: req.user._id,
        idempotencyKey,
      });
      if (existingOrder) {
        return res.status(200).json({
          success: true,
          order: existingOrder,
          message: "Order already placed",
        });
      }
    }

    if (!Array.isArray(orderItems) || orderItems.length === 0) {
      return next(new HandleErorr("Order items cannot be empty", 400));
    }

    const sanitizedPaymentInfo = sanitizeInitialPaymentInfo(paymentInfo);

    // Aggregate requested quantities per product to catch duplicate entries
    const productDocs = new Map();
    const qtyByProduct = new Map();
    for (const item of orderItems) {
      if (!isValidPositiveInt(item?.quantity)) {
        return next(
          new HandleErorr(
            "Each order item must have a positive integer quantity",
            400,
          ),
        );
      }
      if (!item.product) {
        return next(
          new HandleErorr("Each order item must include a product ID", 400),
        );
      }
      const key = String(item.product);
      qtyByProduct.set(key, (qtyByProduct.get(key) || 0) + Number(item.quantity));
    }

    // Validate all products and stock before making any database changes
    for (const [productId, totalQty] of qtyByProduct.entries()) {
      const product = await Product.findById(productId);
      if (!product) {
        return next(new HandleErorr(`Product not found: ${productId}`, 404));
      }
      if (product.stock < totalQty) {
        return next(
          new HandleErorr(`Not enough stock for product: ${product.name}`, 400),
        );
      }
      productDocs.set(productId, product);
    }

    // Build order items and itemPrice strictly from database product prices
    let rawItemPrice = 0;
    const verifiedOrderItems = orderItems.map((item) => {
      const product = productDocs.get(String(item.product));
      const qty = Number(item.quantity);
      rawItemPrice += product.price * qty;
      return {
        name: product.name,
        price: product.price,
        quantity: qty,
        image: product.images?.[0]?.url || readTrimmedString(item.image) || "",
        product: product._id,
      };
    });
    const itemPrice = roundCurrency(rawItemPrice);

    // Validate and atomically reserve optional coupon against server-computed itemPrice
    let discountPrice = 0;
    let appliedCoupon = undefined;
    if (readTrimmedString(couponCode)) {
      const { coupon, discount } = await calculateCouponDiscount(
        couponCode,
        itemPrice,
        req.user._id,
      );
      const reserved = await redeemCouponAtomic(coupon, req.user._id);
      if (!reserved) {
        return next(
          new HandleErorr(
            "Coupon is no longer available or usage limit reached",
            400,
          ),
        );
      }
      redeemedCoupon = reserved;
      discountPrice = discount;
      appliedCoupon = { code: reserved.code, discountAmount: discount };
    }

    const taxableAmount = roundCurrency(Math.max(0, itemPrice - discountPrice));
    const { taxPrice, shippingPrice } = calculateOrderCharges(taxableAmount);
    const totalPrice = roundCurrency(taxableAmount + taxPrice + shippingPrice);

    // Deduct stock atomically for every item before creating the order document
    for (const [productId, totalQty] of qtyByProduct.entries()) {
      const updated = await Product.findOneAndUpdate(
        { _id: productId, stock: { $gte: totalQty } },
        { $inc: { stock: -totalQty } },
        { new: true },
      );
      if (!updated) {
        const name = productDocs.get(productId)?.name || productId;
        throw new HandleErorr(`Not enough stock for product: ${name}`, 400);
      }
      deductedStock.push([productId, totalQty]);
    }

    const order = await Order.create({
      shippingAddress,
      orderItems: verifiedOrderItems,
      paymentInfo: sanitizedPaymentInfo,
      itemPrice,
      discountPrice,
      coupon: appliedCoupon,
      taxPrice,
      shippingPrice,
      totalPrice,
      idempotencyKey,
      user: req.user._id,
    });

    res.status(201).json({
      success: true,
      order,
      message: "Order placed successfully",
    });
  } catch (error) {
    // Roll back stock deductions and coupon reservation on any checkout failure
    await Promise.all(
      deductedStock.map(([productId, totalQty]) =>
        restoreQuantity(productId, totalQty),
      ),
    );
    if (redeemedCoupon) {
      await releaseCouponUsage(redeemedCoupon.code, req.user._id);
    }

    // If a concurrent request with the same idempotencyKey won the insert, return that order
    if (error?.code === 11000 && error.keyPattern?.idempotencyKey) {
      const idempotencyKey =
        readTrimmedString(req.headers["idempotency-key"]) ||
        readTrimmedString(req.body.idempotencyKey);
      const existingOrder = await Order.findOne({
        user: req.user._id,
        idempotencyKey,
      });
      if (existingOrder) {
        return res.status(200).json({
          success: true,
          order: existingOrder,
          message: "Order already placed",
        });
      }
    }
    next(error);
  }
};

// GET SINGLE ORDER (owner or admin only; handles deleted buyers safely)
export const getOrderDetails = async (req, res, next) => {
  const order = await Order.findById(req.params.id).populate(
    "user",
    "name email",
  );
  if (!order || (order.isDeleted && req.user.role !== "admin")) {
    return next(new HandleErorr("Order not found", 404));
  }
  if (!canAccessOrder(order, req.user)) {
    return next(
      new HandleErorr("You are not authorized to view this order", 403),
    );
  }
  res.status(200).json({ success: true, order });
};

// GET ALL ORDERS OF LOGGED-IN USER (excludes soft-deleted orders)
export const getAllOrders = async (req, res, next) => {
  const orders = await Order.find({
    user: req.user._id,
    isDeleted: { $ne: true },
  }).sort("-createdAt");
  res.status(200).json({ success: true, orders });
};

// ADMIN - GET ALL ORDERS (excludes soft-deleted by default unless ?includeDeleted=true)
export const getAllOrderByAdmin = async (req, res, next) => {
  const filter =
    req.query.includeDeleted === "true" ? {} : { isDeleted: { $ne: true } };
  const orders = await Order.find(filter)
    .populate("user", "name email")
    .sort("-createdAt");

  const totalAmount = roundCurrency(
    orders
      .filter((order) => order.orderStatus !== "Cancelled")
      .reduce((total, order) => total + order.totalPrice, 0),
  );

  res.status(200).json({ success: true, orders, totalAmount });
};

// ADMIN - SOFT DELETE ORDER (archives completed/cancelled orders to preserve revenue analytics)
export const DeleteOrderByAdmin = async (req, res, next) => {
  const order = await Order.findById(req.params.id);
  if (!order || order.isDeleted) {
    return next(new HandleErorr("Order not found", 404));
  }
  if (order.orderStatus !== "Delivered" && order.orderStatus !== "Cancelled") {
    return next(
      new HandleErorr("This order is still active and cannot be deleted", 400),
    );
  }

  order.isDeleted = true;
  order.deletedAt = Date.now();
  await order.save({ validateBeforeSave: false });
  res.status(200).json({ success: true, message: "Order archived successfully" });
};

// ADMIN - UPDATE ORDER STATUS with strict transition checks and atomic cancellation
export const updateByAdmin = async (req, res, next) => {
  const newStatus = readTrimmedString(req.body.status);
  if (!newStatus || !Object.hasOwn(ALLOWED_STATUS_TRANSITIONS, newStatus)) {
    return next(
      new HandleErorr(
        "Invalid order status. Allowed: Processing, Shipped, Delivered, Cancelled",
        400,
      ),
    );
  }

  const order = await Order.findById(req.params.id);
  if (!order || order.isDeleted) {
    return next(new HandleErorr("Order not found", 404));
  }

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[order.orderStatus] || [];
  if (!allowedNext.includes(newStatus)) {
    return next(
      new HandleErorr(
        `Cannot change order status from ${order.orderStatus} to ${newStatus}`,
        400,
      ),
    );
  }

  const updateFields = { orderStatus: newStatus };
  if (newStatus === "Delivered") {
    updateFields.deliveredAt = Date.now();
  }
  if (newStatus === "Cancelled") {
    updateFields.cancelledAt = Date.now();
  }

  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order._id, orderStatus: order.orderStatus, isDeleted: { $ne: true } },
    { $set: updateFields },
    { new: true },
  );
  if (!updatedOrder) {
    return next(
      new HandleErorr(
        "Order status was modified by another request, please retry",
        409,
      ),
    );
  }

  if (newStatus === "Cancelled") {
    await restoreOrderInventory(updatedOrder, { releaseCoupon: true });
  }

  res.status(200).json({ success: true, order: updatedOrder });
};

// Cancel an order atomically by its owner (or admin) and restore stock/coupon usage once
export const cancelOrder = async (req, res, next) => {
  const filter = {
    _id: req.params.id,
    orderStatus: "Processing",
    isDeleted: { $ne: true },
  };
  if (req.user.role !== "admin") {
    filter.user = req.user._id;
  }

  const cancelledOrder = await Order.findOneAndUpdate(
    filter,
    { $set: { orderStatus: "Cancelled", cancelledAt: Date.now() } },
    { new: true },
  );

  if (!cancelledOrder) {
    const existing = await Order.findById(req.params.id);
    if (!existing || (existing.isDeleted && req.user.role !== "admin")) {
      return next(new HandleErorr("Order not found", 404));
    }
    if (!canAccessOrder(existing, req.user)) {
      return next(
        new HandleErorr("You are not authorized to cancel this order", 403),
      );
    }
    return next(
      new HandleErorr(
        `Order cannot be cancelled once it is ${existing.orderStatus}`,
        400,
      ),
    );
  }

  await restoreOrderInventory(cancelledOrder, { releaseCoupon: true });
  res.status(200).json({
    success: true,
    message: "Order cancelled successfully",
    order: cancelledOrder,
  });
};

// Submit a return request for a delivered order within the configured return window
export const requestOrderReturn = async (req, res, next) => {
  const reason = readTrimmedString(req.body.reason);
  if (!reason) {
    return next(new HandleErorr("Please provide a reason for return", 400));
  }

  const order = await Order.findById(req.params.id);
  if (!order || order.isDeleted) {
    return next(new HandleErorr("Order not found", 404));
  }
  if (order.user.toString() !== req.user._id.toString()) {
    return next(
      new HandleErorr(
        "You are not authorized to request a return for this order",
        403,
      ),
    );
  }
  if (order.orderStatus !== "Delivered") {
    return next(new HandleErorr("Only delivered orders can be returned", 400));
  }

  const returnWindowDays = Math.max(
    1,
    Number(process.env.RETURN_WINDOW_DAYS) || 7,
  );
  if (order.deliveredAt) {
    const windowMs = returnWindowDays * 24 * 60 * 60 * 1000;
    if (Date.now() - order.deliveredAt.getTime() > windowMs) {
      return next(
        new HandleErorr(
          `Return window of ${returnWindowDays} day(s) has expired`,
          400,
        ),
      );
    }
  }

  if (order.returnRequest?.status && order.returnRequest.status !== "None") {
    return next(
      new HandleErorr(
        `Return request already ${order.returnRequest.status.toLowerCase()}`,
        400,
      ),
    );
  }

  order.returnRequest = {
    status: "Requested",
    reason,
    requestedAt: Date.now(),
  };
  await order.save({ validateBeforeSave: false });

  res.status(200).json({
    success: true,
    message: "Return request submitted successfully",
    order,
  });
};

// ADMIN - PROCESS RETURN REQUEST atomically and restore product stock once completed
export const updateReturnStatus = async (req, res, next) => {
  const nextStatus = readTrimmedString(req.body.status);
  if (!nextStatus || !["Approved", "Rejected", "Completed"].includes(nextStatus)) {
    return next(
      new HandleErorr(
        "Invalid return status. Allowed: Approved, Rejected, Completed",
        400,
      ),
    );
  }

  const order = await Order.findById(req.params.id);
  if (!order || order.isDeleted) {
    return next(new HandleErorr("Order not found", 404));
  }

  const currentStatus = order.returnRequest?.status || "None";
  const allowedNext = ALLOWED_RETURN_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    return next(
      new HandleErorr(
        `Cannot change return status from ${currentStatus} to ${nextStatus}`,
        400,
      ),
    );
  }

  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order._id, "returnRequest.status": currentStatus },
    { $set: { "returnRequest.status": nextStatus } },
    { new: true },
  );
  if (!updatedOrder) {
    return next(
      new HandleErorr(
        "Return request was modified by another request, please retry",
        409,
      ),
    );
  }

  // Restock returned items once the return is completed
  if (nextStatus === "Completed") {
    await restoreOrderInventory(updatedOrder, { releaseCoupon: false });
  }

  res.status(200).json({
    success: true,
    message: `Return request marked as ${nextStatus}`,
    order: updatedOrder,
  });
};
