// src/controllers/categoryController.js
import Category from "../models/categoryModel.js";

/**
 * Get all categories for the logged-in user
 * Optional filter by type via query param
 */
export const getCategories = async (req, res) => {
  try {
    const { type } = req.query;
    const userId = req.user._id;

    // Fetch categories that are either global (user: null) or belong to the logged-in user
    const query = { $or: [{ user: null }, { user: userId }] };
    if (type) query.type = type;

    const categories = await Category.find(query).sort({ name: 1 });
    res.json(categories);
  } catch (err) {
    console.error("getCategories error", err);
    res.status(500).json({ message: "Failed to fetch categories" });
  }
};

/**
 * Create a new category (user-specific or global if user not provided)
 */
export const createCategory = async (req, res) => {
  try {
    const { name, type, user } = req.body;
    const userId = req.user._id;

    if (!name || !type) {
      return res.status(400).json({ message: "Name and type are required" });
    }

    // If no user provided, default to logged-in user
    const categoryUser = user || userId;

    // Check for duplicate category for this user
    const exists = await Category.findOne({ name, user: categoryUser });
    if (exists) {
      return res.status(400).json({ message: "Category already exists" });
    }

    const category = await Category.create({ name, type, user: categoryUser });
    res.status(201).json(category);
  } catch (err) {
    console.error("createCategory error", err);
    res.status(500).json({ message: "Failed to create category" });
  }
};

/**
 * Update an existing category
 */
export const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, type } = req.body;

    const category = await Category.findById(id);
    if (!category) return res.status(404).json({ message: "Category not found" });

    if (name) category.name = name;
    if (type) category.type = type;

    await category.save();
    res.json(category);
  } catch (err) {
    console.error("updateCategory error", err);
    res.status(500).json({ message: "Failed to update category" });
  }
};

/**
 * Delete a category
 */
export const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const category = await Category.findById(id);
    if (!category) return res.status(404).json({ message: "Category not found" });

    await Category.deleteOne({ _id: id });
    res.json({ message: "Category deleted" });
  } catch (err) {
    console.error("deleteCategory error", err);
    res.status(500).json({ message: "Failed to delete category" });
  }
};
