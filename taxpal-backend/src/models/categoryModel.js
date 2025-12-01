// src/models/categoryModel.js
import mongoose from "mongoose";

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  type: { type: String, enum: ["income", "expense"], required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false }, // optional per-user
  createdAt: { type: Date, default: Date.now }
});

const Category = mongoose.model("Category", categorySchema);
export default Category;
