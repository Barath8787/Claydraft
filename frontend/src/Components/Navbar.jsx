import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  User,
  X,
} from "lucide-react";
import { useStore } from "../context/useStore";

const NAV_LINKS = [
  { label: "Shop", to: "/shop" },
  { label: "Best Sellers", to: "/shop?sort=-ratings" },
  { label: "Offers", to: "/#offers" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

// Sticky olive announcement bar and warm ivory editorial navigation header
export default function Navbar() {
  const navigate = useNavigate();
  const { user, cart, wishlist, publicCoupons } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [keyword, setKeyword] = useState("");

  const topCoupon = publicCoupons[0];

  // Submit header search query to the shop catalog
  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = keyword.trim();
    navigate(trimmed ? `/shop?keyword=${encodeURIComponent(trimmed)}` : "/shop");
    setSearchOpen(false);
    setMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 bg-cream/95 backdrop-blur border-b border-line">
      {/* Top olive announcement bar powered by live backend coupons */}
      <div className="bg-olive text-cream">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-8 flex items-center justify-center md:justify-between text-[10px] tracking-[0.16em] uppercase">
          <span className="flex items-center gap-1.5">
            <Truck size={12} strokeWidth={1.5} />
            Handcrafted ceramics delivered safely across India
          </span>
          <span className="hidden md:flex items-center gap-1.5">
            <Sparkles size={12} strokeWidth={1.5} />
            {topCoupon
              ? `Use code ${topCoupon.code} — ${topCoupon.discountType === "percentage" ? `${topCoupon.discountValue}% off` : `₹${topCoupon.discountValue} off`}`
              : "Small-batch stoneware made to last"}
          </span>
          <span className="hidden lg:inline opacity-80">INR (₹)</span>
        </div>
      </div>

      {/* Main alabaster header row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Serif brand wordmark */}
        <Link to="/" className="shrink-0 leading-none group">
          <span className="font-serif text-[23px] sm:text-[26px] tracking-[0.14em] text-ink font-medium block">
            CLAYDRAFT
          </span>
          <span className="text-[8px] uppercase tracking-[0.34em] text-muted block mt-0.5">
            Earth &bull; Form &bull; Home
          </span>
        </Link>

        {/* Centered uppercase desktop navigation */}
        <nav className="hidden lg:flex items-center gap-8" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              className="text-[11px] uppercase tracking-[0.16em] text-ink/80 hover:text-olive transition-colors"
            >
              {link.label}
            </Link>
          ))}
          {user?.role === "admin" && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.16em] text-olive font-medium hover:text-olive-dark transition-colors"
            >
              <ShieldCheck size={13} strokeWidth={1.6} />
              Admin
            </Link>
          )}
        </nav>

        {/* Right utility icons */}
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Search products"
            className="p-1.5 text-ink/80 hover:text-olive transition-colors"
          >
            {searchOpen ? <X size={18} strokeWidth={1.5} /> : <Search size={18} strokeWidth={1.5} />}
          </button>

          <Link
            to={user ? "/account?tab=wishlist" : "/login"}
            aria-label="Wishlist"
            className="relative p-1.5 text-ink/80 hover:text-olive transition-colors hidden sm:inline-flex"
          >
            <Heart size={18} strokeWidth={1.5} />
            {wishlist.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-olive text-cream text-[9px] flex items-center justify-center">
                {wishlist.length}
              </span>
            )}
          </Link>

          <Link
            to={user ? "/account" : "/login"}
            aria-label={user ? "Account" : "Sign in"}
            className="p-1.5 text-ink/80 hover:text-olive transition-colors"
          >
            <User size={18} strokeWidth={1.5} />
          </Link>

          <Link
            to="/cart"
            aria-label="Shopping cart"
            className="relative p-1.5 text-ink/80 hover:text-olive transition-colors"
          >
            <ShoppingBag size={18} strokeWidth={1.5} />
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-olive text-cream text-[9px] font-medium flex items-center justify-center">
              {cart.totalItems || 0}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="lg:hidden p-1.5 text-ink/80 hover:text-olive transition-colors"
          >
            {menuOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {/* Expandable minimal search drawer */}
      {searchOpen && (
        <div className="border-t border-line bg-surface">
          <form
            onSubmit={handleSearch}
            className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-3"
          >
            <Search size={16} strokeWidth={1.5} className="text-muted shrink-0" />
            <input
              type="text"
              autoFocus
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search vases, bowls, mugs, tableware..."
              className="w-full bg-transparent text-sm text-ink placeholder:text-muted/70 focus:outline-none py-1"
            />
            <button type="submit" className="btn-olive py-2 px-5 shrink-0">
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <div className="lg:hidden border-t border-line bg-cream">
          <nav className="px-6 py-5 flex flex-col gap-4">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                className="text-xs uppercase tracking-[0.18em] text-ink/85 hover:text-olive transition-colors"
              >
                {link.label}
              </Link>
            ))}
            <Link
              to={user ? "/account?tab=wishlist" : "/login"}
              onClick={() => setMenuOpen(false)}
              className="text-xs uppercase tracking-[0.18em] text-ink/85 hover:text-olive transition-colors"
            >
              Wishlist ({wishlist.length})
            </Link>
            {user?.role === "admin" && (
              <Link
                to="/admin"
                onClick={() => setMenuOpen(false)}
                className="text-xs uppercase tracking-[0.18em] text-olive font-medium"
              >
                Admin Dashboard
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
