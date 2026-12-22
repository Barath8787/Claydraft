import { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, Minus, Plus, Star } from "lucide-react";
import { useStore } from "../context/useStore";
import { formatPrice, getProductImage } from "../lib/api";

// Reusable editorial product card with wishlist toggle and live cart quantity stepper
export default function ProductCard({ product }) {
  const {
    cart,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    toggleWishlist,
    wishlistIds,
  } = useStore();
  const [busy, setBusy] = useState(false);

  const isSaved = wishlistIds.has(product._id);
  const outOfStock = product.stock <= 0;
  const cartItem = cart.items?.find(
    (item) => (item.product?._id || item.product) === product._id,
  );
  const cartQty = cartItem?.quantity || 0;

  // Run a cart action while guarding against rapid double-clicks
  const runCartAction = async (action) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="group flex flex-col">
      {/* Soft linen square image container */}
      <div className="relative aspect-square bg-linen overflow-hidden border border-line/60">
        <Link to={`/product/${product._id}`} className="block w-full h-full">
          <img
            src={getProductImage(product)}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>

        {/* Wishlist toggle button */}
        <button
          type="button"
          onClick={() => toggleWishlist(product._id)}
          aria-label={isSaved ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-surface/90 text-ink flex items-center justify-center transition-colors hover:text-olive"
        >
          <Heart
            size={15}
            strokeWidth={1.6}
            className={isSaved ? "fill-olive text-olive" : ""}
          />
        </button>

        {outOfStock && (
          <span className="absolute bottom-3 left-3 bg-cream/95 text-ink px-2.5 py-1 text-[9px] uppercase tracking-[0.16em] border border-line">
            Sold Out
          </span>
        )}
      </div>

      {/* Product meta and circular olive quick-add / quantity stepper */}
      <div className="pt-3.5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <Link
            to={`/product/${product._id}`}
            className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-ink truncate hover:text-olive transition-colors"
          >
            {product.name}
          </Link>
          <p className="text-[11px] text-muted mt-0.5 truncate">
            {product.category}
            {product.numOfReviews > 0 && (
              <span className="inline-flex items-center gap-0.5 ml-2 text-ink/75">
                <Star size={10} className="fill-olive text-olive" />
                {product.ratings}
              </span>
            )}
          </p>
          <p className="text-xs font-medium text-ink mt-1.5">
            {formatPrice(product.price)}
          </p>
        </div>

        {cartQty > 0 ? (
          <div
            aria-label={`${cartQty} ${product.name} in cart`}
            className="h-7 rounded-full bg-olive text-cream inline-flex items-center shrink-0 overflow-hidden"
          >
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runCartAction(() =>
                  cartQty === 1
                    ? removeFromCart(product._id)
                    : updateCartQuantity(product._id, cartQty - 1),
                )
              }
              aria-label={`Decrease quantity of ${product.name}`}
              className="w-6 h-full flex items-center justify-center hover:bg-olive-dark transition-colors disabled:opacity-50"
            >
              <Minus size={12} strokeWidth={2} />
            </button>
            <span className="min-w-5 text-center text-[11px] font-medium tabular-nums">
              {cartQty}
            </span>
            <button
              type="button"
              disabled={busy || cartQty >= product.stock}
              onClick={() =>
                runCartAction(() => updateCartQuantity(product._id, cartQty + 1))
              }
              aria-label={`Increase quantity of ${product.name}`}
              className="w-6 h-full flex items-center justify-center hover:bg-olive-dark transition-colors disabled:opacity-40"
            >
              <Plus size={12} strokeWidth={2} />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy || outOfStock}
            onClick={() => runCartAction(() => addToCart(product._id, 1))}
            aria-label={`Add ${product.name} to cart`}
            className="w-7 h-7 rounded-full bg-olive text-cream flex items-center justify-center shrink-0 transition-colors hover:bg-olive-dark disabled:bg-line disabled:text-muted disabled:cursor-not-allowed"
          >
            <Plus size={14} strokeWidth={2} />
          </button>
        )}
      </div>
    </article>
  );
}
