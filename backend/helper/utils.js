// Escape HTML special characters before inserting dynamic text into email templates
export const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Pick only explicitly whitelisted fields from an object to prevent mass assignment
export const pickFields = (source, allowedFields) => {
  const result = {};
  if (!source || typeof source !== "object") {
    return result;
  }
  for (const field of allowedFields) {
    if (source[field] !== undefined) {
      result[field] = source[field];
    }
  }
  return result;
};

// Normalize an email address safely (returns empty string for non-string input)
export const normalizeEmail = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

// Return a trimmed string only for valid string/number primitives; otherwise null
export const readTrimmedString = (value) => {
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value).trim();
  }
  return null;
};

// Verify a URL uses http:// or https:// protocol (blocks javascript:, data:, etc.)
export const isSafeHttpUrl = (value) => {
  if (typeof value !== "string") {
    return false;
  }
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

// Check whether a value is a positive integer (>= 1)
export const isValidPositiveInt = (value) => {
  const num = Number(value);
  return Number.isInteger(num) && num >= 1;
};

// Round monetary values consistently to 2 decimal places
export const roundCurrency = (value) => Number((Number(value) || 0).toFixed(2));

// Recompute and assign numOfReviews and average ratings on a product document
export const recalculateProductRatings = (product) => {
  const reviews = product.reviews || [];
  const total = reviews.reduce((sum, rev) => sum + Number(rev.rating || 0), 0);
  product.numOfReviews = reviews.length;
  product.ratings =
    reviews.length > 0 ? roundCurrency(total / reviews.length) : 0;
  return { ratings: product.ratings, numOfReviews: product.numOfReviews };
};

// Build a shared responsive HTML layout for transactional emails
export const buildEmailLayout = ({ title, subtitle = "", bodyHtml }) => {
  const appName = escapeHtml(process.env.APP_NAME || "Claydraft");
  const safeTitle = escapeHtml(title);
  const safeSubtitle = subtitle
    ? `<p style="margin:8px 0 0;color:#dbeafe;font-size:15px;">${escapeHtml(subtitle)}</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background:#f4f7fb;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fb;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 8px 25px rgba(0,0,0,.08);">
          <tr>
            <td align="center" style="background:#2563eb;padding:28px;color:#ffffff;">
              <h1 style="margin:0;font-size:24px;">${safeTitle}</h1>
              ${safeSubtitle}
            </td>
          </tr>
          <tr>
            <td style="padding:32px;color:#374151;">${bodyHtml}</td>
          </tr>
          <tr>
            <td align="center" style="background:#f9fafb;padding:20px;color:#9ca3af;font-size:12px;">
              &copy; ${new Date().getFullYear()} ${appName}. All rights reserved.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};
