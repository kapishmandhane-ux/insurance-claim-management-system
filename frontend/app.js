/**
 * Insurance Claim Management System - Vanilla JS Client Utilities
 */

const API_BASE = "";

// Format currency as INR
function formatCurrency(amount) {
  if (amount === null || amount === undefined) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(amount);
}

// Format date string
function formatDate(dateStr) {
  if (!dateStr) return "N/A";
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

// Get CSS class for claim status badge
function getStatusBadge(status) {
  if (!status) return `<span class="badge badge-submitted">UNKNOWN</span>`;
  const s = status.toUpperCase();
  const cls = `badge-${s.toLowerCase().replace(/_/g, "-")}`;
  return `<span class="badge ${cls}">${s}</span>`;
}

// Get CSS class for eligibility badge
function getEligibilityBadge(status) {
  if (!status) return "";
  if (status === "ELIGIBLE") {
    return `<span class="badge badge-eligible">✓ ${status}</span>`;
  } else if (status.startsWith("INELIGIBLE")) {
    return `<span class="badge badge-ineligible">⚠ ${status}</span>`;
  } else {
    return `<span class="badge badge-review">⚡ ${status}</span>`;
  }
}

// Helper to make API requests with unified error handling
async function apiRequest(endpoint, options = {}) {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        "Content-Type": "application/json",
        ...options.headers
      },
      ...options
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      const errorMsg = data && data.detail ? data.detail : `Server error: ${res.statusText}`;
      throw new Error(errorMsg);
    }

    return data;
  } catch (err) {
    console.error("API Request Failed:", err);
    throw err;
  }
}

// Show simple toast or alert modal
function showNotification(message, isError = false) {
  alert(message);
}
