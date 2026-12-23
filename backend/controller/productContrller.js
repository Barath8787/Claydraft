import Product from "../models/productmodel.js";
import Cart from "../models/cartModel.js";
import User from "../models/userModel.js";
import HandleErorr from "../helper/errorHandler.js";
import APIHelper from "../helper/ApiHelper.js";
import { deleteCloudinaryImage } from "../helper/cloudinary.js";
import {
  isSafeHttpUrl,
  pickFields,
  readTrimmedString,
  recalculateProductRatings,
} from "../helper/utils.js";

const ALLOWED_PRODUCT_FIELDS = [
  "name",
  "price",
  "description",
  "images",
  "category",
  "stock",
];
const MAX_RESULTS_PER_PAGE = 50;

// Whitelist product fields and ensure every image URL uses http:// or https://
const sanitizeProductPayload = (body) => {
  const payload = pickFields(body, ALLOWED_PRODUCT_FIELDS);
  if (payload.images !== undefined) {
    if (!Array.isArray(payload.images)) {
      throw new HandleErorr("Images must be an array", 400);
    }
    for (const img of payload.images) {
      if (!img || !isSafeHttpUrl(img.url)) {
        throw new HandleErorr(
          "Each image URL must be a valid http or https link",
          400,
        );
      }
    }
  }
  return payload;
};

// Remove a deleted review from a product document and persist recalculated ratings
const removeReviewFromProduct = async (product, reviewId) => {
  product.reviews = product.reviews.filter(
    (review) => review._id.toString() !== reviewId,
  );
  recalculateProductRatings(product);
  await product.save({ validateBeforeSave: false });
};

// add product-------------------------
export const addProduct = async (req, res, next) => {
  const payload = sanitizeProductPayload(req.body);
  payload.user = req.user._id;
  const product = await Product.create(payload);
  res.status(201).json({
    success: true,
    product,
  });
};

// get all products-------------------------
export const GetAllproducts = async (req, res, next) => {
  const apiHelper = new APIHelper(Product.find(), req.query)
    .search()
    .filter()
    .sort();
  const productsCount = await apiHelper.query.clone().countDocuments();

  // Clamp page size and current page to safe bounds
  const resultPerPage = Math.min(
    MAX_RESULTS_PER_PAGE,
    Math.max(1, parseInt(req.query.limit, 10) || 5),
  );
  const totalpages = Math.ceil(productsCount / resultPerPage);
  const currentPage = Math.max(1, parseInt(req.query.page, 10) || 1);
  if (currentPage > totalpages && totalpages > 0) {
    return next(new HandleErorr("Page not found", 404));
  }
  apiHelper.pegination(resultPerPage);

  const products = await apiHelper.query;
  res.status(200).json({
    success: true,
    products,
    productsCount,
    resultPerPage,
    totalpages,
    currentPage,
  });
};

// get single product-------------------------
export const GetSingleProduct = async (req, res, next) => {
  const product = await Product.findById(req.params.id);
  if (!product) {
    return next(new HandleErorr("Product not found", 404));
  }
  res.status(200).json({
    success: true,
    product,
  });
};

// update product-------------------------
export const updateProduct = async (req, res, next) => {
  const payload = sanitizeProductPayload(req.body);
  const updatedProduct = await Product.findByIdAndUpdate(
    req.params.id,
    payload,
    { new: true, runValidators: true },
  );
  if (!updatedProduct) {
    return next(new HandleErorr("Product not found", 404));
  }
  res.status(200).json({
    success: true,
    product: updatedProduct,
  });
};

// Delete product and clean up orphan references from carts and wishlists-------------------------
export const deleteProduct = async (req, res, next) => {
  const deletedProduct = await Product.findByIdAndDelete(req.params.id);
  if (!deletedProduct) {
    return next(new HandleErorr("Product not found", 404));
  }

  await Promise.all([
    Cart.updateMany(
      { "items.product": deletedProduct._id },
      { $pull: { items: { product: deletedProduct._id } } },
    ),
    User.updateMany(
      { wishlist: deletedProduct._id },
      { $pull: { wishlist: deletedProduct._id } },
    ),
    ...deletedProduct.images.map((img) =>
      deleteCloudinaryImage(img.public_id),
    ),
  ]);

  res.status(200).json({
    success: true,
    message: "Product deleted successfully",
  });
};

// Create or update a user's product review and recalculate ratings-------------------------
export const createProductReview = async (req, res, next) => {
  const { rating, productId } = req.body;
  const comment = readTrimmedString(req.body.comment);
  if (!productId) {
    return next(new HandleErorr("Product ID is required", 400));
  }
  if (!comment) {
    return next(new HandleErorr("Review comment cannot be empty", 400));
  }
  const numericRating = Number(rating);
  if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
    return next(new HandleErorr("Rating must be a number between 1 and 5", 400));
  }

  const product = await Product.findById(productId);
  if (!product) {
    return next(new HandleErorr("Product not found", 404));
  }

  const existingReview = product.reviews.find(
    (rev) => rev.user.toString() === req.user._id.toString(),
  );
  if (existingReview) {
    existingReview.name = req.user.name;
    existingReview.rating = numericRating;
    existingReview.comment = comment;
  } else {
    product.reviews.push({
      user: req.user._id,
      name: req.user.name,
      rating: numericRating,
      comment,
    });
  }

  recalculateProductRatings(product);
  await product.save({ validateBeforeSave: false });
  res.status(200).json({
    success: true,
    message: "Review added successfully",
  });
};

// Legacy admin endpoint to view product reviews (query param ?id=...)--------------------
export const viewProductReviews = async (req, res, next) => {
  const product = await Product.findById(req.query.id);
  if (!product) {
    return next(new HandleErorr("Product not found", 404));
  }
  res.status(200).json({
    success: true,
    reviews: product.reviews,
  });
};

// Admin view all products--------------------
export const adminViewProducts = async (req, res) => {
  const products = await Product.find().sort("-createdAt");
  res.status(200).json({
    success: true,
    products,
  });
};

// Legacy admin endpoint to delete a product review (query params ?productId=...&id=...)--------------------
export const deleteReview = async (req, res, next) => {
  const product = await Product.findById(req.query.productId);
  if (!product) {
    return next(new HandleErorr("Product not found", 404));
  }
  await removeReviewFromProduct(product, String(req.query.id));
  res.status(200).json({
    success: true,
    message: "Review deleted successfully",
  });
};

// Public endpoint to get all reviews for a single product--------------------
export const getProductReviews = async (req, res, next) => {
  const product = await Product.findById(req.params.id).select(
    "reviews ratings numOfReviews",
  );
  if (!product) {
    return next(new HandleErorr("Product not found", 404));
  }
  res.status(200).json({
    success: true,
    reviews: product.reviews,
    ratings: product.ratings,
    numOfReviews: product.numOfReviews,
  });
};

// Allow a review owner (or admin) to delete a specific review and recalculate ratings--------------------
export const deleteOwnReview = async (req, res, next) => {
  const { productId, reviewId } = req.params;
  const product = await Product.findById(productId);
  if (!product) {
    return next(new HandleErorr("Product not found", 404));
  }

  const targetReview = product.reviews.find(
    (review) => review._id.toString() === reviewId,
  );
  if (!targetReview) {
    return next(new HandleErorr("Review not found", 404));
  }

  const isOwner = targetReview.user.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== "admin") {
    return next(
      new HandleErorr("You are not authorized to delete this review", 403),
    );
  }

  await removeReviewFromProduct(product, reviewId);
  res.status(200).json({
    success: true,
    message: "Review deleted successfully",
  });
};

// welcome message--------------------
export const welcomeMessage = (req, res, next) => {
  res.status(200).json({
    message: "Welcome to the MERN Stack API",
  });
};
