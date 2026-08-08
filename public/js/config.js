/**
 * WheelMart — Frontend configuration.
 *
 * THE single deployment switch for the frontend:
 *  - Local development: keep API_BASE empty (""), the Express server serves
 *    both the pages and the API from the same origin.
 *  - Production (Vercel): set API_BASE to the deployed backend URL,
 *    e.g. "https://wheelmart-api.example.com" (done in Phase 12).
 */

window.WM = window.WM || {};

WM.config = {
  API_BASE: ''
};
