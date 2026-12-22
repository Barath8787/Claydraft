import Category from "../models/categoryModel.js";
import Product from "../models/productmodel.js";
import ErrorHandler from "../helper/errorHandler.js";
import { readTrimmedString } from "../helper/utils.js";

// Convert a category name into a URL-friendly slug
const createSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Get all active categories (public)
export const getAllCategories = async (req, res, next) => {
  const categories = await Category.find({ isActive: true }).sort("name");
  res.status(200).json({
    success: true,
    categories,
  });
};

// Create a new category (admin)
export const createCategory = async (req, res, next) => {
  const name = readTrimmedString(req.body.name);
  if (!name) {
    return next(new ErrorHandler("Category name is required", 400));
  }

  const slug = createSlug(name);
  if (!slug) {
    return next(
      new ErrorHandler("Category name must contain letters or numbers", 400),
    );
  }

  const description =
    req.body.description !== undefined
      ? readTrimmedString(req.body.description) ?? ""
      : "";
  const category = await Category.create({ name, slug, description });

  res.status(201).json({
    success: true,
    message: "Category created successfully",
    category,
  });
};

// Update an existing category (admin)
export const updateCategory = async (req, res, next) => {
  const { isActive } = req.body;
  const update = {};

  if (req.body.name !== undefined) {
    const name = readTrimmedString(req.body.name);
    const slug = name ? createSlug(name) : "";
    if (!name || !slug) {
      return next(
        new ErrorHandler("Category name must contain letters or numbers", 400),
      );
    }
    update.name = name;
    update.slug = slug;
  }
  if (req.body.description !== undefined) {
    const description = readTrimmedString(req.body.description);
    if (description === null) {
      return next(new ErrorHandler("Description must be a string", 400));
    }
    update.description = description;
  }
  if (isActive !== undefined) {
    update.isActive = Boolean(isActive);
  }

  const category = await Category.findByIdAndUpdate(req.params.id, update, {
    new: true,
    runValidators: true,
  });
  if (!category) {
    return next(new ErrorHandler("Category not found", 404));
  }

  res.status(200).json({
    success: true,
    message: "Category updated successfully",
    category,
  });
};

// Delete a category only if no products currently reference it (admin)
export const deleteCategory = async (req, res, next) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    return next(new ErrorHandler("Category not found", 404));
  }

  const hasProducts = await Product.exists({
    category: { $in: [category.name, category.slug] },
  });
  if (hasProducts) {
    return next(
      new ErrorHandler(
        "Cannot delete category while products are assigned to it",
        400,
      ),
    );
  }

  await Category.deleteOne({ _id: category._id });
  res.status(200).json({
    success: true,
    message: "Category deleted successfully",
  });
};
