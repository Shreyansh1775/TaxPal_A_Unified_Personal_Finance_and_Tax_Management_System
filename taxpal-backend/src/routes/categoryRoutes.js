// src/routes/categoryRoutes.js
import express from "express";
import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// GET /api/categories?type=income
// Fetch categories for logged-in user and global ones (user: null)
router.get("/", protect, getCategories);

// POST /api/categories
// Create a new category (optional user-specific)
router.post("/", protect, createCategory);

// PUT /api/categories/:id
// Update a category by ID
router.put("/:id", protect, updateCategory);

// DELETE /api/categories/:id
// Delete a category by ID
router.delete("/:id", protect, deleteCategory);

export default router;
