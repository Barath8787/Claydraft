const ALLOWED_FILTER_FIELDS = new Set(["category", "price", "ratings", "stock"]);
const ALLOWED_NUMERIC_FIELDS = new Set(["price", "ratings", "stock"]);
const ALLOWED_OPERATORS = new Set(["gt", "gte", "lt", "lte"]);
const ALLOWED_SORT_FIELDS = new Set([
  "price",
  "ratings",
  "createdAt",
  "name",
  "stock",
]);
const MAX_KEYWORD_LENGTH = 100;
const MAX_PAGE_LIMIT = 50;

// Escape special regular expression characters to prevent regex injection/ReDoS
const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Safely build a MongoDB filter object using whitelisted fields and operators only
const buildSafeFilter = (queryString) => {
  const safeFilter = {};

  for (const [key, rawValue] of Object.entries(queryString || {})) {
    if (!ALLOWED_FILTER_FIELDS.has(key)) {
      continue;
    }

    // Handle range objects such as price[gte]=100&price[lte]=500
    if (
      rawValue &&
      typeof rawValue === "object" &&
      !Array.isArray(rawValue) &&
      ALLOWED_NUMERIC_FIELDS.has(key)
    ) {
      const range = {};
      for (const [op, opValue] of Object.entries(rawValue)) {
        if (!ALLOWED_OPERATORS.has(op)) {
          continue;
        }
        const numericValue = Number(opValue);
        if (Number.isFinite(numericValue)) {
          range[`$${op}`] = numericValue;
        }
      }
      if (Object.keys(range).length > 0) {
        safeFilter[key] = range;
      }
      continue;
    }

    // Handle exact match on allowed numeric fields
    if (ALLOWED_NUMERIC_FIELDS.has(key)) {
      const numericValue = Number(rawValue);
      if (Number.isFinite(numericValue)) {
        safeFilter[key] = numericValue;
      }
      continue;
    }

    // Handle plain string equality on allowed text fields (e.g. category)
    if (typeof rawValue === "string" && rawValue.trim().length > 0) {
      safeFilter[key] = rawValue.trim();
    }
  }

  return safeFilter;
};

// Helper class for safe product search, filtering, sorting, and pagination
class APIHelper {
  constructor(query, queryString) {
    this.query = query;
    this.queryString = queryString;
  }

  // Case-insensitive product name search with regex escaping and max length guard
  search() {
    if (
      typeof this.queryString.keyword === "string" &&
      this.queryString.keyword.trim().length > 0
    ) {
      const trimmed = this.queryString.keyword.trim().slice(0, MAX_KEYWORD_LENGTH);
      this.query = this.query.find({
        name: {
          $regex: escapeRegex(trimmed),
          $options: "i",
        },
      });
    }
    return this;
  }

  // Apply whitelisted filters without allowing arbitrary MongoDB operator injection
  filter() {
    const safeFilter = buildSafeFilter(this.queryString);
    this.query = this.query.find(safeFilter);
    return this;
  }

  // Sort products by whitelisted query fields (e.g. ?sort=price,-ratings); newest first by default
  sort() {
    if (typeof this.queryString.sort === "string" && this.queryString.sort.trim()) {
      const sortTokens = this.queryString.sort
        .split(",")
        .map((token) => token.trim())
        .filter((token) => {
          const field = token.startsWith("-") ? token.slice(1) : token;
          return ALLOWED_SORT_FIELDS.has(field);
        });
      if (sortTokens.length > 0) {
        this.query = this.query.sort(sortTokens.join(" "));
        return this;
      }
    }
    this.query = this.query.sort("-createdAt");
    return this;
  }

  // Paginate results while clamping page (>= 1) and limit (1..MAX_PAGE_LIMIT)
  pegination(resultPerPage) {
    const safeLimit = Math.min(
      MAX_PAGE_LIMIT,
      Math.max(1, parseInt(resultPerPage, 10) || 5),
    );
    const currentPage = Math.max(1, parseInt(this.queryString.page, 10) || 1);
    const skip = safeLimit * (currentPage - 1);
    this.query = this.query.limit(safeLimit).skip(skip);
    return this;
  }
}

export default APIHelper;
