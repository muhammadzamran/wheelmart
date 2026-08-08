'use strict';

/**
 * WheelMart Inspection Report helpers.
 *
 * The five category scores are stored as 0–100 percentages. The Overall
 * Rating is always DERIVED from them (never stored), so the headline number
 * can never disagree with the bars beneath it.
 */

const { INSPECTION_FIELDS } = require('../models/vehicle.model');

/** Human-readable labels, kept server-side so API consumers stay in sync. */
const INSPECTION_LABELS = {
  exterior_body: 'Exterior & Body',
  engine_transmission: 'Engine / Transmission / Clutch',
  suspension_steering: 'Suspension / Steering',
  interior: 'Interior',
  ac_heater: 'AC / Heater'
};

/** Clamps any input to a whole number between 0 and 100. */
function clampScore(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num)) return 0;
  return Math.min(100, Math.max(0, num));
}

/** Normalizes a request body into the five clamped score fields. */
function normalizeScores(body) {
  const scores = {};
  INSPECTION_FIELDS.forEach((field) => {
    scores[field] = clampScore(body[field]);
  });
  return scores;
}

/**
 * Builds the API representation of an inspection.
 * Returns null when a vehicle has never been inspected, so the frontend can
 * hide the section entirely rather than showing a misleading row of zeros.
 *
 * @param {Object|null} row - raw vehicle_inspections row
 * @returns {{categories: Array, overallPercent: number, overallOutOfTen: number}|null}
 */
function buildReport(row) {
  if (!row) return null;

  const categories = INSPECTION_FIELDS.map((field) => ({
    key: field,
    label: INSPECTION_LABELS[field],
    score: clampScore(row[field])
  }));

  const total = categories.reduce((sum, category) => sum + category.score, 0);
  const overallPercent = Math.round(total / categories.length);

  return {
    categories,
    overallPercent,
    // Presented as "8.4/10" on the details page, to one decimal place.
    overallOutOfTen: Math.round((overallPercent / 10) * 10) / 10
  };
}

module.exports = {
  INSPECTION_LABELS,
  clampScore,
  normalizeScores,
  buildReport
};
