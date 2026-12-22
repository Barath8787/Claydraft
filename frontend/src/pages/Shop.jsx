import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from "lucide-react";
import Layout from "../Components/Layout";
import ProductCard from "../Components/ProductCard";
import { useStore } from "../context/useStore";
import { apiFetch } from "../lib/api";

const SORT_OPTIONS = [
  { value: "-createdAt", label: "Newest" },
  { value: "price", label: "Price: Low to High" },
  { value: "-price", label: "Price: High to Low" },
  { value: "-ratings", label: "Top Rated" },
  { value: "name", label: "Name: A–Z" },
];

// Full product catalog wired to backend search, category, price range, sort, and pagination
export default function Shop() {
  const { categories } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const keywordParam = searchParams.get("keyword") || "";
  const categoryParam = searchParams.get("category") || "";
  const sortParam = searchParams.get("sort") || "-createdAt";
  const minPriceParam = searchParams.get("minPrice") || "";
  const maxPriceParam = searchParams.get("maxPrice") || "";
  const pageParam = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);

  const [searchInput, setSearchInput] = useState(keywordParam);
  const [prevKeywordParam, setPrevKeywordParam] = useState(keywordParam);
  if (prevKeywordParam !== keywordParam) {
    setPrevKeywordParam(keywordParam);
    setSearchInput(keywordParam);
  }
  const [minPrice, setMinPrice] = useState(minPriceParam);
  const [maxPrice, setMaxPrice] = useState(maxPriceParam);
  const [products, setProducts] = useState([]);
  const [meta, setMeta] = useState({ productsCount: 0, totalpages: 1, currentPage: 1 });
  const [loadedKey, setLoadedKey] = useState("");
  const [errorState, setErrorState] = useState({ key: "", message: "" });

  const query = new URLSearchParams();
  query.set("limit", "12");
  query.set("page", String(pageParam));
  if (keywordParam) query.set("keyword", keywordParam);
  if (categoryParam) query.set("category", categoryParam);
  if (sortParam) query.set("sort", sortParam);
  if (minPriceParam) query.set("price[gte]", minPriceParam);
  if (maxPriceParam) query.set("price[lte]", maxPriceParam);
  const queryString = query.toString();

  const loading = loadedKey !== queryString;
  const error = errorState.key === queryString ? errorState.message : "";

  useEffect(() => {
    let active = true;
    apiFetch(`/products?${queryString}`)
      .then((data) => {
        if (!active) return;
        setProducts(data.products || []);
        setMeta({
          productsCount: data.productsCount || 0,
          totalpages: data.totalpages || 1,
          currentPage: data.currentPage || 1,
        });
        setErrorState({ key: "", message: "" });
        setLoadedKey(queryString);
      })
      .catch((err) => {
        if (!active) return;
        setProducts([]);
        setErrorState({ key: queryString, message: err.message });
        setLoadedKey(queryString);
      });

    return () => {
      active = false;
    };
  }, [queryString]);

  // Update URL search params while resetting pagination to page 1 when filters change
  const updateParams = (patch, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    if (resetPage) next.delete("page");
    setSearchParams(next);
  };

  // Apply keyword and price filter form values
  const handleApplyFilters = (e) => {
    e.preventDefault();
    updateParams({
      keyword: searchInput.trim(),
      minPrice: minPrice.trim(),
      maxPrice: maxPrice.trim(),
    });
  };

  // Clear all active catalog filters
  const handleReset = () => {
    setSearchInput("");
    setMinPrice("");
    setMaxPrice("");
    setSearchParams({});
  };

  return (
    <Layout>
      {/* Editorial page header */}
      <section className="bg-linen border-b border-line py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Collection</p>
            <h1 className="font-serif text-4xl sm:text-5xl text-ink mt-2">
              {categoryParam || "All Pieces"}
            </h1>
          </div>
          <p className="text-xs text-muted uppercase tracking-[0.16em]">
            {meta.productsCount} item{meta.productsCount === 1 ? "" : "s"}
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10">
        {/* Filter and sort toolbar */}
        <div className="bg-surface border border-line p-4 sm:p-5 mb-8 space-y-4">
          <form
            onSubmit={handleApplyFilters}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
          >
            <div className="md:col-span-4 relative">
              <Search
                size={15}
                strokeWidth={1.5}
                className="text-muted absolute left-3.5 top-1/2 -translate-y-1/2"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search products..."
                className="field-input pl-10"
              />
            </div>

            <div className="md:col-span-2">
              <input
                type="number"
                min="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min ₹"
                className="field-input"
              />
            </div>

            <div className="md:col-span-2">
              <input
                type="number"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max ₹"
                className="field-input"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={sortParam}
                onChange={(e) => updateParams({ sort: e.target.value })}
                aria-label="Sort products"
                className="field-input"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex gap-2">
              <button type="submit" className="btn-olive flex-1 py-2.5 px-3">
                <SlidersHorizontal size={13} />
                Filter
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="btn-outline py-2.5 px-3"
              >
                Reset
              </button>
            </div>
          </form>

          {/* Category quick pills */}
          {categories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line">
              <button
                type="button"
                onClick={() => updateParams({ category: "" })}
                className={`px-3.5 py-1.5 text-[10px] uppercase tracking-[0.16em] border transition-colors ${
                  !categoryParam
                    ? "bg-olive text-cream border-olive"
                    : "bg-cream text-ink border-line hover:border-olive"
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => updateParams({ category: cat.name })}
                  className={`px-3.5 py-1.5 text-[10px] uppercase tracking-[0.16em] border transition-colors ${
                    categoryParam === cat.name
                      ? "bg-olive text-cream border-olive"
                      : "bg-cream text-ink border-line hover:border-olive"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product results grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="animate-pulse">
                <div className="aspect-square bg-sand/70" />
                <div className="h-3 bg-sand/70 mt-3 w-3/4" />
                <div className="h-2.5 bg-sand/60 mt-2 w-1/2" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="bg-surface border border-line p-10 text-center">
            <p className="text-sm text-danger">{error}</p>
            <button type="button" onClick={handleReset} className="btn-outline mt-4">
              Clear Filters
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="bg-surface border border-line p-12 text-center">
            <p className="font-serif text-2xl text-ink">No matching pieces found</p>
            <p className="text-xs text-muted mt-2">
              Try clearing your filters or searching with a different keyword.
            </p>
            <button type="button" onClick={handleReset} className="btn-olive mt-5">
              View All Pieces
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}

        {/* Pagination controls */}
        {meta.totalpages > 1 && (
          <div className="mt-12 flex items-center justify-center gap-4">
            <button
              type="button"
              disabled={meta.currentPage <= 1}
              onClick={() => updateParams({ page: String(meta.currentPage - 1) }, false)}
              className="btn-outline py-2 px-4"
            >
              <ChevronLeft size={14} />
              Prev
            </button>
            <span className="text-xs uppercase tracking-[0.16em] text-muted">
              Page {meta.currentPage} of {meta.totalpages}
            </span>
            <button
              type="button"
              disabled={meta.currentPage >= meta.totalpages}
              onClick={() => updateParams({ page: String(meta.currentPage + 1) }, false)}
              className="btn-outline py-2 px-4"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    </Layout>
  );
}
