// src/controllers/dashboardController.js
import Transaction from "../models/transactionModel.js";
import Category from "../models/categoryModel.js";

// -----------------------
// INDIAN SLABS (same as taxController)
// -----------------------
const NEW_REGIME_SLABS = [
  { upTo: 300000, rate: 0 },
  { upTo: 600000, rate: 0.05 },
  { upTo: 900000, rate: 0.10 },
  { upTo: 1200000, rate: 0.15 },
  { upTo: 1500000, rate: 0.20 },
  { upTo: null, rate: 0.30 },
];

function computeTaxNewRegime(taxableIncome) {
  if (taxableIncome <= 700000) return 0;

  let tax = 0;
  let lower = 0;

  for (const slab of NEW_REGIME_SLABS) {
    const upper = slab.upTo ?? Infinity;

    if (taxableIncome > lower) {
      const amt = Math.min(taxableIncome, upper) - lower;
      tax += amt * slab.rate;
    }

    lower = upper;
    if (taxableIncome <= upper) break;
  }

  return Math.round(tax + tax * 0.04); // add cess
}

export const getDashboard = async (req, res) => {
  try {
    const userId = req.user._id;

    // totals
    const agg = await Transaction.aggregate([
      { $match: { user: userId } },
      {
        $group: {
          _id: "$type",
          total: { $sum: "$amount" }
        }
      }
    ]);

    let incomeTotal = 0, expenseTotal = 0;
    agg.forEach(a => {
      if (a._id === "income") incomeTotal = a.total;
      if (a._id === "expense") expenseTotal = a.total;
    });

    // compute annual taxable income (simple approach: income − expense)
    const annualTaxable = Math.max(incomeTotal - expenseTotal, 0);

    // compute tax
    const estimatedAnnualTax = computeTaxNewRegime(annualTaxable);

    // recent transactions
    const recent = await Transaction.find({ user: userId })
      .sort({ date: -1 })
      .limit(8);

    // pie chart data
    const pieAgg = await Transaction.aggregate([
      { $match: { user: userId, type: "expense" } },
      { $group: { _id: "$category", total: { $sum: "$amount" } } },
      { $sort: { total: -1 } }
    ]);

    const categories = await Category.find().sort({ name: 1 });

    res.json({
      totals: {
        income: incomeTotal || 0,
        expense: expenseTotal || 0,
        savings: (incomeTotal - expenseTotal) || 0,
        estimatedTax: estimatedAnnualTax      // <-- finally valid
      },
      recent,
      pie: pieAgg,
      categories
    });

  } catch (err) {
    console.error("dashboard error", err);
    res.status(500).json({ message: "Server error dashboard" });
  }
};
