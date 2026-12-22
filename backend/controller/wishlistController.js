import User from "../models/userModel.js";
import Product from "../models/productmodel.js";
import ErrorHandler from "../helper/errorHandler.js";

const WISHLIST_POPULATE_FIELDS = "name price images ratings stock category";

// Populate a user's wishlist and automatically clean out references to deleted products
const loadCleanWishlist = async (userId) => {
  const user = await User.findById(userId)
    .select("wishlist")
    .populate("wishlist", WISHLIST_POPULATE_FIELDS);
  if (!user) {
    throw new ErrorHandler("User not found", 404);
  }

  const validItems = user.wishlist.filter((product) => product !== null);
  if (validItems.length !== user.wishlist.length) {
    await User.findByIdAndUpdate(userId, {
      $set: { wishlist: validItems.map((product) => product._id) },
    });
  }
  return validItems;
};

// Get the logged-in user's wishlist with product details
export const getWishlist = async (req, res, next) => {
  res.status(200).json({
    success: true,
    wishlist: await loadCleanWishlist(req.user._id),
  });
};

// Add a product to the logged-in user's wishlist
export const addToWishlist = async (req, res, next) => {
  const { productId } = req.params;
  const product = await Product.findById(productId);
  if (!product) {
    return next(new ErrorHandler("Product not found", 404));
  }

  await User.findByIdAndUpdate(req.user._id, {
    $addToSet: { wishlist: productId },
  });

  res.status(200).json({
    success: true,
    message: "Product added to wishlist",
    wishlist: await loadCleanWishlist(req.user._id),
  });
};

// Remove a product from the logged-in user's wishlist
export const removeFromWishlist = async (req, res, next) => {
  const { productId } = req.params;
  await User.findByIdAndUpdate(req.user._id, {
    $pull: { wishlist: productId },
  });

  res.status(200).json({
    success: true,
    message: "Product removed from wishlist",
    wishlist: await loadCleanWishlist(req.user._id),
  });
};
