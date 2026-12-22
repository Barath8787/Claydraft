import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";
import { useStore } from "../context/useStore";
import { apiFetch, formatPrice, getProductImage } from "../lib/api";

// Shopping cart page with live quantity updates, stock warnings, and coupon preview
export default function Cart() {
  const navigate = useNavigate();
  const { user, cart, updateCartQuantity, removeFromCart, clearCart } = useStore();
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  // Preview a coupon discount against the current cart subtotal
  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setApplyingCoupon(true);
    try {
      const data = await apiFetch("/coupon/apply", {
        method: "POST",
        body: { code: couponCode.trim(), orderAmount: cart.subtotal },
      });
      setAppliedCoupon(data);
      toast.success(`Coupon ${data.coupon.code} applied`);
    } catch (err) {
      setAppliedCoupon(null);
      toast.error(err.message);
    } finally {
      setApplyingCoupon(false);
    }
  };

  // Pass validated coupon code along to checkout
  const proceedToCheckout = () => {
    const code = appliedCoupon?.coupon?.code;
    navigate(code ? `/checkout?coupon=${encodeURIComponent(code)}` : "/checkout");
  };

  if (!user) {
    return (
      <Layout>
        <div className="max-w-lg mx-auto px-4 py-24 text-center">
          <ShoppingBag size={36} strokeWidth={1.2} className="mx-auto text-olive" />
          <h1 className="font-serif text-4xl text-ink mt-4">Your Cart</h1>
          <p className="text-sm text-muted mt-2">
            Sign in to view your saved pieces and check out securely.
          </p>
          <div className="mt-7 flex items-center justify-center gap-3">
            <Link to="/login" className="btn-olive">
              Sign In
            </Link>
            <Link to="/shop" className="btn-outline">
              Continue Shopping
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  const discount = appliedCoupon ? appliedCoupon.discount : 0;
  const estimatedTotal = Math.max(0, cart.subtotal - discount);

  return (
    <Layout>
      <section className="bg-linen border-b border-line py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Shopping Bag</p>
            <h1 className="font-serif text-4xl sm:text-5xl text-ink mt-2">
              Your Cart
            </h1>
          </div>
          {cart.items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setAppliedCoupon(null);
                clearCart();
              }}
              className="text-[10px] uppercase tracking-[0.18em] text-muted hover:text-danger transition-colors"
            >
              Clear Cart
            </button>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        {cart.items.length === 0 ? (
          <div className="bg-surface border border-line p-14 text-center">
            <p className="font-serif text-3xl text-ink">Your cart is empty</p>
            <p className="text-xs text-muted mt-2">
              Explore our stoneware, bowls, and vases to find pieces for your home.
            </p>
            <Link to="/shop" className="btn-olive mt-6">
              Explore Shop
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Cart line items */}
            <div className="lg:col-span-8 divide-y divide-line border-t border-b border-line">
              {cart.items.map(({ product, quantity, hasInsufficientStock }) => (
                <div
                  key={product._id}
                  className="py-6 flex flex-col sm:flex-row gap-5 items-start sm:items-center"
                >
                  <Link
                    to={`/product/${product._id}`}
                    className="w-24 h-24 bg-linen border border-line shrink-0 overflow-hidden"
                  >
                    <img
                      src={getProductImage(product)}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </Link>

                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/product/${product._id}`}
                      className="text-xs font-semibold uppercase tracking-[0.14em] text-ink hover:text-olive"
                    >
                      {product.name}
                    </Link>
                    <p className="text-[11px] text-muted mt-1">{product.category}</p>
                    <p className="text-xs text-ink mt-1.5">
                      {formatPrice(product.price)} each
                    </p>
                    {hasInsufficientStock && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-danger mt-2">
                        <AlertTriangle size={12} />
                        Only {product.stock} left in stock — please adjust quantity
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4 w-full sm:w-auto justify-between">
                    <div className="inline-flex items-center border border-line bg-surface">
                      <button
                        type="button"
                        disabled={quantity <= 1}
                        onClick={() => {
                          setAppliedCoupon(null);
                          updateCartQuantity(product._id, quantity - 1);
                        }}
                        className="p-2 text-ink hover:text-olive disabled:opacity-40"
                        aria-label="Decrease quantity"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="px-3 text-xs font-medium">{quantity}</span>
                      <button
                        type="button"
                        disabled={quantity >= product.stock}
                        onClick={() => {
                          setAppliedCoupon(null);
                          updateCartQuantity(product._id, quantity + 1);
                        }}
                        className="p-2 text-ink hover:text-olive disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <p className="text-sm font-medium text-ink min-w-20 text-right">
                      {formatPrice(product.price * quantity)}
                    </p>

                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        removeFromCart(product._id);
                      }}
                      aria-label={`Remove ${product.name}`}
                      className="text-muted hover:text-danger p-1"
                    >
                      <Trash2 size={15} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Order summary card */}
            <aside className="lg:col-span-4">
              <div className="bg-surface border border-line p-6 space-y-5 sticky top-28">
                <h2 className="section-title">Order Summary</h2>

                <form onSubmit={handleApplyCoupon} className="space-y-2">
                  <label className="eyebrow flex items-center gap-1.5" htmlFor="cart-coupon">
                    <Tag size={11} className="text-olive" />
                    Coupon Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="cart-coupon"
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="e.g. SAVE10"
                      className="field-input uppercase"
                    />
                    <button
                      type="submit"
                      disabled={applyingCoupon}
                      className="btn-outline px-4 shrink-0"
                    >
                      Apply
                    </button>
                  </div>
                </form>

                <div className="border-t border-line pt-4 space-y-2.5 text-xs">
                  <div className="flex justify-between text-muted">
                    <span>Subtotal ({cart.totalItems} items)</span>
                    <span className="text-ink">{formatPrice(cart.subtotal)}</span>
                  </div>
                  {appliedCoupon && (
                    <div className="flex justify-between text-olive">
                      <span>Discount ({appliedCoupon.coupon.code})</span>
                      <span>-{formatPrice(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted">
                    <span>Shipping &amp; Tax</span>
                    <span>Calculated at checkout</span>
                  </div>
                </div>

                <div className="border-t border-line pt-4 flex justify-between items-center">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">
                    Estimated Total
                  </span>
                  <span className="text-lg font-medium text-ink">
                    {formatPrice(estimatedTotal)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={cart.hasStockIssues}
                  onClick={proceedToCheckout}
                  className="btn-olive w-full"
                >
                  Proceed To Checkout
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </Layout>
  );
}
