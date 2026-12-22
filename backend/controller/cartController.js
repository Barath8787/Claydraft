import Cart from "../models/cartModel.js";
import Product from "../models/productmodel.js";
import ErrorHandler from "../helper/errorHandler.js";
import { isValidPositiveInt, roundCurrency } from "../helper/utils.js";

const MAX_CART_ITEMS = 50;

// Atomically find or create a user's cart without colliding on concurrent first writes
const getOrCreateCart = async (userId) =>
  Cart.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId, items: [] } },
    { new: true, upsert: true },
  );

// Populate cart products, drop deleted products, compute subtotal, and flag stock shortages
const formatCartResponse = async (cart) => {
  await cart.populate("items.product", "name price images stock category");
  const validItems = cart.items.filter((item) => item.product !== null);
  if (validItems.length !== cart.items.length) {
    cart.items = validItems;
    await cart.save();
  }

  let hasStockIssues = false;
  let totalItems = 0;
  let subtotal = 0;

  const items = validItems.map((item) => {
    const hasInsufficientStock = item.quantity > item.product.stock;
    if (hasInsufficientStock) {
      hasStockIssues = true;
    }
    totalItems += item.quantity;
    subtotal += item.product.price * item.quantity;
    return {
      product: item.product,
      quantity: item.quantity,
      hasInsufficientStock,
    };
  });

  return {
    items,
    totalItems,
    subtotal: roundCurrency(subtotal),
    hasStockIssues,
  };
};

// Get the logged-in user's cart
export const getCart = async (req, res, next) => {
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    return res.status(200).json({
      success: true,
      cart: { items: [], totalItems: 0, subtotal: 0, hasStockIssues: false },
    });
  }

  res.status(200).json({
    success: true,
    cart: await formatCartResponse(cart),
  });
};

// Add a product to the cart (or increment quantity if already present)
export const addCartItem = async (req, res, next) => {
  const { productId, quantity = 1 } = req.body;
  if (!productId) {
    return next(new ErrorHandler("Product ID is required", 400));
  }
  if (!isValidPositiveInt(quantity)) {
    return next(new ErrorHandler("Quantity must be a positive integer", 400));
  }

  const qty = Number(quantity);
  const product = await Product.findById(productId);
  if (!product) {
    return next(new ErrorHandler("Product not found", 404));
  }

  const cart = await getOrCreateCart(req.user._id);
  const existingItem = cart.items.find(
    (item) => item.product.toString() === productId.toString(),
  );

  if (!existingItem && cart.items.length >= MAX_CART_ITEMS) {
    return next(
      new ErrorHandler(`Cart cannot contain more than ${MAX_CART_ITEMS} items`, 400),
    );
  }

  const newQty = existingItem ? existingItem.quantity + qty : qty;
  if (product.stock < newQty) {
    return next(
      new ErrorHandler(`Only ${product.stock} item(s) available in stock`, 400),
    );
  }

  if (existingItem) {
    existingItem.quantity = newQty;
  } else {
    cart.items.push({ product: productId, quantity: qty });
  }
  await cart.save();

  res.status(200).json({
    success: true,
    message: "Item added to cart",
    cart: await formatCartResponse(cart),
  });
};

// Update the quantity of a specific product in the cart
export const updateCartItemQuantity = async (req, res, next) => {
  const { productId } = req.params;
  if (!isValidPositiveInt(req.body.quantity)) {
    return next(new ErrorHandler("Quantity must be a positive integer", 400));
  }

  const qty = Number(req.body.quantity);
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    return next(new ErrorHandler("Cart not found", 404));
  }

  const item = cart.items.find(
    (entry) => entry.product.toString() === productId.toString(),
  );
  if (!item) {
    return next(new ErrorHandler("Item not found in cart", 404));
  }

  const product = await Product.findById(productId);
  if (!product) {
    return next(new ErrorHandler("Product not found", 404));
  }
  if (product.stock < qty) {
    return next(
      new ErrorHandler(`Only ${product.stock} item(s) available in stock`, 400),
    );
  }

  item.quantity = qty;
  await cart.save();

  res.status(200).json({
    success: true,
    message: "Cart updated successfully",
    cart: await formatCartResponse(cart),
  });
};

// Remove a single product from the cart
export const removeCartItem = async (req, res, next) => {
  const { productId } = req.params;
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart) {
    return next(new ErrorHandler("Cart not found", 404));
  }

  const initialLength = cart.items.length;
  cart.items = cart.items.filter(
    (item) => item.product.toString() !== productId.toString(),
  );
  if (cart.items.length === initialLength) {
    return next(new ErrorHandler("Item not found in cart", 404));
  }

  await cart.save();
  res.status(200).json({
    success: true,
    message: "Item removed from cart",
    cart: await formatCartResponse(cart),
  });
};

// Clear all items from the logged-in user's cart
export const clearCart = async (req, res, next) => {
  await Cart.findOneAndUpdate(
    { user: req.user._id },
    { $set: { items: [] } },
  );
  res.status(200).json({
    success: true,
    message: "Cart cleared successfully",
    cart: { items: [], totalItems: 0, subtotal: 0, hasStockIssues: false },
  });
};
