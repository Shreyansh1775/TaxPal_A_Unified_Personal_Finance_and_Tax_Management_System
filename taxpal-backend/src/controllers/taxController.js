// controllers/taxController.js
import fs from "fs";
import path from "path";
import TaxRecord from "../models/taxModel.js";

// Countries & states placeholders (CSV loading removed)
let countries = [];
let states = [];

// Fetch all countries
export const getCountries = (req, res) => {
  res.json(countries);
};

// Fetch states by country
export const getStatesByCountry = (req, res) => {
  const { countryCode } = req.params;
  const filteredStates = states.filter(
    (state) => state.country_code === countryCode
  );
  res.json(filteredStates);
};

// ========================
// INDIAN NEW REGIME SLABS
// FY 2024–25 / AY 2025–26 (kept as in your file)
// ========================
const NEW_REGIME_SLABS = [
  { upTo: 300000, rate: 0 },
  { upTo: 600000, rate: 0.05 },
  { upTo: 900000, rate: 0.10 },
  { upTo: 1200000, rate: 0.15 },
  { upTo: 1500000, rate: 0.20 },
  { upTo: null, rate: 0.30 },
];

// Compute slab tax (expects ANNUAL taxableIncome)
function computeTaxNewRegime(taxableIncome) {
  // NOTE: this rebate check was in your original file.
  // It assumes a rebate threshold (700000) — keep as-is for now,
  // because tax rules/rebates can change. We're leaving rebate logic intact,
  // but applying it to annual taxable income (this fixes the main bug).
  if (taxableIncome <= 700000) {
    return 0;
  }

  let tax = 0;
  let lowerBound = 0;

  for (const slab of NEW_REGIME_SLABS) {
    const upper = slab.upTo === null ? Infinity : slab.upTo;

    if (taxableIncome > lowerBound) {
      const amountInSlab = Math.min(taxableIncome, upper) - lowerBound;
      tax += amountInSlab * slab.rate;
    }

    lowerBound = upper;
    if (upper === Infinity || taxableIncome <= upper) break;
  }

  // Add health & education cess (4%)
  return tax + tax * 0.04;
}

// Single calculateTax export (clean, no duplicates)
export const calculateTax = async (req, res) => {
  try {
    const {
      country,
      state,
      filingStatus,
      quarter,
      income,
      expenses,
      retirement,
      insurance,
      homeOffice,
    } = req.body;

    if (income == null || !quarter || !country || !state || !filingStatus) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    // Convert deduction fields to numbers
    const numExpenses = Number(expenses) || 0;
    const numRetirement = Number(retirement) || 0;
    const numInsurance = Number(insurance) || 0;
    const numHome = Number(homeOffice) || 0;

    const totalDeductionsQuarter = numExpenses + numRetirement + numInsurance + numHome;


    // -------------------------------
// USA TAX LOGIC (TEMPORARY)
// -------------------------------

// -------------------------------
// USA TAX LOGIC (TEMPORARY)
// -------------------------------


if (String(country).toUpperCase() === "US") {

  const taxableIncomeQuarter = Math.max(Number(income) - totalDeductionsQuarter, 0);

  const estimatedTaxQuarter = taxableIncomeQuarter * 0.22;

  await TaxRecord.updateMany(
    { country, state, filingStatus, quarter, status: "active" },
    { $set: { status: "archived" } }
  );

  const newRecord = new TaxRecord({
    country,
    state,
    filingStatus,
    quarter,
    income,
    expenses,
    retirement,
    insurance,
    homeOffice,
    estimatedTax: estimatedTaxQuarter,
    status: "active",
  });

  await newRecord.save();

  return res.json({
    message: "Tax calculated successfully (USA placeholder)",
    taxableIncomeQuarter,
    taxableIncomeAnnual: taxableIncomeQuarter * 4,
    estimatedTax: estimatedTaxQuarter,
    estimatedAnnualTax: estimatedTaxQuarter * 4,
    record: newRecord,
  });
}





    // IMPORTANT: If country is India (assume code "IN"), we must annualize
    // the quarterly values before applying annual slabs.
    let annualIncome;
    let annualDeductions;
    if (country === "IN" || country === "India" || country === "in") {
      // income submitted from frontend is quarterly — convert to annual
      annualIncome = Number(income) * 4;
      annualDeductions = totalDeductionsQuarter * 4;
    } else {
      // For non-India, fallback: treat provided income as annual already
      annualIncome = Number(income);
      annualDeductions = totalDeductionsQuarter;
    }

    const taxableIncomeAnnual = Math.max(annualIncome - annualDeductions, 0);

    // Apply tax on annual taxable income
    const estimatedAnnualTax = computeTaxNewRegime(taxableIncomeAnnual);

    // If you want quarterly payable (for calendar/estimates), divide by 4
    const estimatedTax = estimatedAnnualTax / 4;

    // Archive existing active record for same quarter (if any)
    await TaxRecord.updateMany(
      { country, state, filingStatus, quarter, status: "active" },
      { $set: { status: "archived" } }
    );

    // Save new record as active — store the quarterly inputs and computed estimatedTax
    const newRecord = new TaxRecord({
      country,
      state,
      filingStatus,
      quarter,
      income,
      expenses,
      retirement,
      insurance,
      homeOffice,
      estimatedTax,
      status: "active",
    });

    await newRecord.save();

    // Return both quarterly and annual numbers so frontend can display correctly
    res.json({
      message: "Tax calculated successfully",
      taxableIncomeQuarter: Math.max(Number(income) - totalDeductionsQuarter, 0),
      taxableIncomeAnnual,
      estimatedTax, // quarterly share
      estimatedAnnualTax,
      record: newRecord,
    });
  } catch (err) {
    console.error("❌ Tax calculation error:", err);
    res.status(500).json({ message: "Error calculating tax", error: err });
  }
};

// Fetch Tax Records (history)
export const getTaxHistory = async (req, res) => {
  try {
    const records = await TaxRecord.find().sort({ createdAt: -1 });
    res.json(records);
  } catch (err) {
    res.status(500).json({ message: "Error fetching history", error: err });
  }
};

// Return Real-Time Tax Calendar Events (only active records)
export const getTaxCalendar = async (req, res) => {
  try {
    const currentYear = new Date().getFullYear();

    // Only active records within current year
    const records = await TaxRecord.find({
      status: "active",
      createdAt: { $gte: new Date(`${currentYear}-01-01`), $lte: new Date(`${currentYear}-12-31`) },
    });

    const quartersWithRecords = new Map();
    records.forEach((record) => {
      quartersWithRecords.set(record.quarter, record);
    });

    const events = [];

    const addQuarterEvents = (q, month, day) => {
      if (quartersWithRecords.has(q)) {
        const record = quartersWithRecords.get(q);
        events.push(
          {
            type: "reminder",
            title: `Reminder: ${q} Estimated Tax Payment`,
            date: `${currentYear}-${month}-01`,
            description: `Reminder for ${q} estimated tax payment due on ${month}-${day}, ${currentYear}`,
          },
          {
            type: "payment",
            title: `${q} Estimated Tax Payment`,
            date: `${currentYear}-${month}-${day}`,
            description: `${q} estimated tax payment due`,
            amount: record.estimatedTax,
          }
        );
      }
    };

    addQuarterEvents("Q1", "03", "15");
    addQuarterEvents("Q2", "06", "15");
    addQuarterEvents("Q3", "09", "15");
    addQuarterEvents("Q4", "12", "15");

    res.json(events);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch tax calendar", error: err });
  }
};
