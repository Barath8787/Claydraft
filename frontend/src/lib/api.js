const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";

// Shared fetch wrapper that always includes httpOnly auth cookies and normalizes JSON errors
export const apiFetch = async (path, options = {}) => {
  const { body, headers = {}, ...rest } = options;
  const isJsonBody = body !== undefined && !(body instanceof FormData);

  const response = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: {
      ...(isJsonBody ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body !== undefined
      ? { body: isJsonBody ? JSON.stringify(body) : body }
      : {}),
    ...rest,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(
      data?.message || `Request failed (${response.status})`,
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
};

// Format monetary amounts consistently across the storefront
export const formatPrice = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

// Resolve a product image URL with a local ceramic fallback image
export const getProductImage = (product) =>
  product?.images?.[0]?.url || "/Slider_2.jpg";

// Format an ISO date string cleanly for order and coupon displays
export const formatDate = (dateValue) => {
  if (!dateValue) return "—";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// Generate a lightweight idempotency key to avoid duplicate order submissions
export const createIdempotencyKey = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
