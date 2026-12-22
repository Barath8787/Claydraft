import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Truck,
} from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";
import { useStore } from "../context/useStore";
import { apiFetch, formatPrice, getProductImage } from "../lib/api";

// Single product view with image gallery, cart/wishlist actions, and live review CRUD
export default function ProductDetail() {
  const { id } = useParams();
  const { user, addToCart, toggleWishlist, wishlistIds } = useStore();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prodRes, revRes] = await Promise.all([
        apiFetch(`/product/${id}`),
        apiFetch(`/product/${id}/reviews`),
      ]);
      setProduct(prodRes.product);
      setReviews(revRes.reviews || []);
      setActiveImage(0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.all([apiFetch(`/product/${id}`), apiFetch(`/product/${id}/reviews`)])
      .then(([prodRes, revRes]) => {
        if (!active) return;
        setProduct(prodRes.product);
        setReviews(revRes.reviews || []);
        setActiveImage(0);
        setError("");
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  // Submit or update the current user's review for this product
  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.error("Please sign in to leave a review");
      return;
    }
    setSubmittingReview(true);
    try {
      await apiFetch("/product/review", {
        method: "POST",
        body: { productId: id, rating: Number(rating), comment: comment.trim() },
      });
      toast.success("Review saved");
      setComment("");
      await loadProduct();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  // Delete a review owned by the current user (or admin)
  const handleDeleteReview = async (reviewId) => {
    try {
      await apiFetch(`/product/${id}/review/${reviewId}`, { method: "DELETE" });
      toast.success("Review deleted");
      await loadProduct();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12 animate-pulse">
          <div className="aspect-square bg-sand/70" />
          <div className="space-y-4 py-6">
            <div className="h-3 bg-sand/70 w-24" />
            <div className="h-10 bg-sand/70 w-2/3" />
            <div className="h-6 bg-sand/70 w-32" />
            <div className="h-24 bg-sand/60 w-full" />
          </div>
        </div>
      </Layout>
    );
  }

  if (error || !product) {
    return (
      <Layout>
        <div className="max-w-xl mx-auto px-4 py-24 text-center">
          <p className="font-serif text-3xl text-ink">Piece not found</p>
          <p className="text-xs text-muted mt-2">{error}</p>
          <Link to="/shop" className="btn-olive mt-6">
            Back to Shop
          </Link>
        </div>
      </Layout>
    );
  }

  const images =
    product.images && product.images.length > 0
      ? product.images
      : [{ url: getProductImage(product), public_id: "fallback" }];
  const isSaved = wishlistIds.has(product._id);
  const outOfStock = product.stock <= 0;

  return (
    <Layout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <Link
          to="/shop"
          className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted hover:text-olive transition-colors mb-8"
        >
          <ArrowLeft size={13} strokeWidth={1.5} />
          Back to Collection
        </Link>

        {/* Product details split layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
          {/* Image gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-square bg-linen border border-line overflow-hidden">
              <img
                src={images[activeImage]?.url || getProductImage(product)}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                {images.map((img, idx) => (
                  <button
                    key={img.public_id || idx}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    className={`aspect-square bg-linen border overflow-hidden transition-colors ${
                      activeImage === idx ? "border-olive" : "border-line"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={`${product.name} view ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product purchase column */}
          <div className="lg:col-span-5 flex flex-col justify-start">
            <p className="eyebrow">{product.category}</p>
            <h1 className="font-serif text-4xl sm:text-5xl text-ink mt-2 leading-tight">
              {product.name}
            </h1>

            <div className="flex items-center gap-4 mt-4">
              <span className="text-xl font-medium text-ink">
                {formatPrice(product.price)}
              </span>
              {product.numOfReviews > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-muted">
                  <Star size={13} className="fill-olive text-olive" />
                  {product.ratings} ({product.numOfReviews} review
                  {product.numOfReviews === 1 ? "" : "s"})
                </span>
              )}
            </div>

            <p className="text-sm leading-7 text-muted mt-6 pb-6 border-b border-line">
              {product.description}
            </p>

            {/* Stock badge */}
            <p className="text-[11px] uppercase tracking-[0.16em] mt-5">
              {outOfStock ? (
                <span className="text-danger font-medium">Out of Stock</span>
              ) : (
                <span className="text-olive font-medium">
                  In Stock &bull; {product.stock} available
                </span>
              )}
            </p>

            {/* Quantity selector & CTA buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center border border-line bg-surface">
                <button
                  type="button"
                  disabled={quantity <= 1 || outOfStock}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-3 text-ink hover:text-olive disabled:opacity-40"
                  aria-label="Decrease quantity"
                >
                  <Minus size={14} />
                </button>
                <span className="px-4 text-sm font-medium">{quantity}</span>
                <button
                  type="button"
                  disabled={quantity >= product.stock || outOfStock}
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  className="p-3 text-ink hover:text-olive disabled:opacity-40"
                  aria-label="Increase quantity"
                >
                  <Plus size={14} />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product._id, quantity)}
                className="btn-olive flex-1 min-w-44"
              >
                {outOfStock ? "Sold Out" : "Add To Cart"}
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product._id)}
                aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
                className="btn-outline px-4"
              >
                <Heart
                  size={16}
                  strokeWidth={1.5}
                  className={isSaved ? "fill-olive text-olive" : ""}
                />
              </button>
            </div>

            {/* Delivery assurances */}
            <div className="mt-8 pt-6 border-t border-line space-y-3 text-xs text-muted">
              <p className="flex items-center gap-2.5">
                <Truck size={15} strokeWidth={1.5} className="text-olive" />
                Carefully packed in eco-friendly protective cushioning.
              </p>
              <p className="flex items-center gap-2.5">
                <RotateCcw size={15} strokeWidth={1.5} className="text-olive" />
                Eligible for return requests within 7 days of delivery.
              </p>
            </div>
          </div>
        </div>

        {/* Customer Reviews Section */}
        <section className="mt-20 pt-12 border-t border-line grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <p className="eyebrow">Customer Notes</p>
            <h2 className="font-serif text-3xl text-ink mt-2">
              Reviews ({reviews.length})
            </h2>

            <form
              onSubmit={handleReviewSubmit}
              className="mt-6 bg-surface border border-line p-6 space-y-4"
            >
              <h3 className="section-title">Write a Review</h3>
              <div>
                <label className="eyebrow block mb-2">Rating</label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRating(value)}
                      aria-label={`Rate ${value} out of 5`}
                      className="p-1"
                    >
                      <Star
                        size={18}
                        className={
                          value <= rating
                            ? "fill-olive text-olive"
                            : "text-line"
                        }
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="eyebrow block mb-2" htmlFor="review-comment">
                  Comment
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share how this piece fits into your space..."
                  className="field-input resize-none"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReview}
                className="btn-olive w-full"
              >
                {submittingReview ? "Submitting..." : "Submit Review"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <div className="bg-surface border border-line p-8 text-center">
                <p className="text-sm text-muted">
                  No reviews yet. Be the first to share your thoughts.
                </p>
              </div>
            ) : (
              reviews.map((rev) => {
                const canDelete =
                  user &&
                  (rev.user === user._id ||
                    rev.user?._id === user._id ||
                    user.role === "admin");
                return (
                  <div
                    key={rev._id}
                    className="bg-surface border border-line p-5 flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-ink">
                          {rev.name}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[11px] text-olive">
                          <Star size={11} className="fill-olive text-olive" />
                          {rev.rating}
                        </span>
                      </div>
                      <p className="text-sm text-muted leading-6 mt-2">
                        {rev.comment}
                      </p>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev._id)}
                        aria-label="Delete review"
                        className="text-muted hover:text-danger p-1"
                      >
                        <Trash2 size={15} strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </Layout>
  );
}
