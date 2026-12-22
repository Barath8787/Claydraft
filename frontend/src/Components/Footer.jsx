import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  Lock,
  Mail,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import toast from "react-hot-toast";
import { useStore } from "../context/useStore";

// Warm sand newsletter band paired with structured alabaster footer
export default function Footer() {
  const { categories, user } = useStore();
  const [email, setEmail] = useState("");

  // Confirm newsletter subscription locally until a newsletter API is added
  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    toast.success("Thanks for subscribing to Claydraft updates");
    setEmail("");
  };

  return (
    <footer className="mt-20">
      {/* Warm sand newsletter strip matching reference layout */}
      <section className="bg-sand border-t border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink">
              Stay Inspired
            </h3>
            <p className="text-sm text-muted mt-1.5 max-w-md">
              Small-batch releases, private coupon codes, and quiet studio notes.
            </p>
          </div>
          <form
            onSubmit={handleSubscribe}
            className="w-full md:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="field-input sm:w-72"
            />
            <button type="submit" className="btn-olive shrink-0">
              Subscribe
            </button>
          </form>
        </div>
      </section>

      {/* Main alabaster footer */}
      <div className="bg-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10">
          {/* Brand summary */}
          <div className="lg:col-span-2">
            <Link to="/" className="inline-block leading-none">
              <span className="font-serif text-2xl tracking-[0.14em] text-ink font-medium block">
                CLAYDRAFT
              </span>
              <span className="text-[8px] uppercase tracking-[0.34em] text-muted block mt-1">
                Earth &bull; Form &bull; Home
              </span>
            </Link>
            <p className="text-xs leading-6 text-muted mt-4 max-w-xs">
              Thoughtfully shaped stoneware, tableware, and calm home accents crafted
              in small batches from natural clay.
            </p>
            <div className="flex items-center gap-4 mt-5 text-muted">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="hover:text-olive transition-colors"
              >
                <Camera size={16} strokeWidth={1.5} />
              </a>
              <Link
                to="/contact"
                aria-label="Email studio"
                className="hover:text-olive transition-colors"
              >
                <Mail size={16} strokeWidth={1.5} />
              </Link>
            </div>
          </div>

          {/* Shop links from live backend categories */}
          <div>
            <h4 className="section-title mb-4">Shop</h4>
            <ul className="space-y-2.5 text-xs text-muted">
              <li>
                <Link to="/shop" className="hover:text-olive transition-colors">
                  All Pieces
                </Link>
              </li>
              <li>
                <Link
                  to="/shop?sort=-ratings"
                  className="hover:text-olive transition-colors"
                >
                  Best Sellers
                </Link>
              </li>
              {categories.slice(0, 4).map((cat) => (
                <li key={cat._id}>
                  <Link
                    to={`/shop?category=${encodeURIComponent(cat.name)}`}
                    className="hover:text-olive transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account & studio links */}
          <div>
            <h4 className="section-title mb-4">Explore</h4>
            <ul className="space-y-2.5 text-xs text-muted">
              <li>
                <Link to="/about" className="hover:text-olive transition-colors">
                  Our Story
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-olive transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link
                  to={user ? "/account?tab=orders" : "/login"}
                  className="hover:text-olive transition-colors"
                >
                  Track Orders
                </Link>
              </li>
              <li>
                <Link
                  to={user ? "/account?tab=coupons" : "/login"}
                  className="hover:text-olive transition-colors"
                >
                  My Coupons
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-olive transition-colors">
                  Shopping Cart
                </Link>
              </li>
            </ul>
          </div>

          {/* Service assurances */}
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Truck size={16} strokeWidth={1.5} className="text-olive shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-ink">
                  Safe Packaging
                </p>
                <p className="text-[11px] text-muted mt-0.5">
                  Cushioned dispatch for every fragile piece.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <RotateCcw size={16} strokeWidth={1.5} className="text-olive shrink-0 mt-0.5" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-ink">
                  7-Day Returns
                </p>
                <p className="text-[11px] text-muted mt-0.5">
                  Simple return requests on delivered orders.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              {user?.role === "admin" ? (
                <ShieldCheck size={16} strokeWidth={1.5} className="text-olive shrink-0 mt-0.5" />
              ) : (
                <Lock size={16} strokeWidth={1.5} className="text-olive shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-ink">
                  Secure Checkout
                </p>
                <p className="text-[11px] text-muted mt-0.5">
                  Server-verified pricing and private cookies.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom hairline legal row */}
        <div className="border-t border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-muted">
            <p>&copy; {new Date().getFullYear()} Claydraft. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link to="/about" className="hover:text-olive transition-colors">
                Terms
              </Link>
              <Link to="/contact" className="hover:text-olive transition-colors">
                Privacy Policy
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
