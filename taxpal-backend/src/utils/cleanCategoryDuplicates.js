// src/utils/cleanCategoryDuplicates.js
import mongoose from "mongoose";
import dotenv from "dotenv";
import Category from "../models/categoryModel.js";

dotenv.config();

async function cleanDuplicates() {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("Connected to DB");

    // Find duplicate names
    const duplicates = await Category.aggregate([
      { $group: { _id: "$name", count: { $sum: 1 }, ids: { $push: "$_id" } } },
      { $match: { count: { $gt: 1 } } },
    ]);

    if (duplicates.length === 0) {
      console.log("No duplicate categories found!");
      return;
    }

    console.log("Duplicate categories found:", duplicates.length);

    for (const dup of duplicates) {
      console.log(`Cleaning duplicates for category: "${dup._id}"`);
      const idsToKeep = dup.ids[0]; // keep first one
      const idsToRemove = dup.ids.slice(1);

      await Category.deleteMany({ _id: { $in: idsToRemove } });
      console.log(`Removed ${idsToRemove.length} duplicates`);
    }

    console.log("Duplicate cleaning completed!");
  } catch (err) {
    console.error("Error cleaning duplicates:", err);
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from DB");
    process.exit(0);
  }
}

cleanDuplicates();
