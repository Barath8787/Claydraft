import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Coffee,
  Copy,
  Flame,
  Flower2,
  Globe,
  Heart,
  Lamp,
  Layers,
  Leaf,
  Package,
  ShieldCheck,
  Sparkles,
  Tag,
  Utensils,
} from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";
import ProductCard from "../Components/ProductCard";
import { useStore } from "../context/useStore";
import { apiFetch, formatDate } from "../lib/api";

const PROMISE_ITEMS = [
  {
    icon: Leaf,
    title: "Natural By Design",
    text: "Raw stoneware clays and mineral glazes selected for lasting calm.",
  },
  {
    icon: Heart,
    title: "Made With Care",
    text: "Wheel-thrown and finished in small batches with honest texture.",
  },
  {
    icon: Globe,
    title: "Better For Our Home",
    text: "Plastic-free cushioned dispatch and mindful studio practices.",
  },
  {
    icon: ShieldCheck,
    title: "Built To Last",
    text: "Kiln-fired pieces made for daily rituals and years to come.",
  },
];

// Choose a thin-line icon matching a category name dynamically
const pickCategoryIcon = (name = "") => {
  const lower = name.toLowerCase();
  if (lower.includes("vase") || lower.includes("planter") || lower.includes("decor")) return Flower2;
  if (lower.includes("cup") || lower.includes("mug") || lower.includes("drink")) return Coffee;
  if (lower.includes("bowl") || lower.includes("plate") || lower.includes("table") || lower.includes("dinner")) return Utensils;
  if (lower.includes("lamp") || lower.includes("light")) return Lamp;
  if (lower.includes("candle") || lower.includes("scent") || lower.includes("incense")) return Flame;
  if (lower.includes("set") || lower.includes("bundle")) return Layers;
  if (lower.includes("new") || lower.includes("arrival")) return Sparkles;
  return Package;
};

// Editorial storefront homepage matching the warm ivory & olive reference layout
export default function Home() {
  const { categories, publicCoupons } = useStore();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    // Load featured/best-selling products directly from the backend
    apiFetch("/products?limit=6&sort=-ratings")
      .then((data) => {
        if (active) setProducts(data.products || []);
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Copy a live coupon code to clipboard for quick checkout use
  const copyCoupon = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Copied coupon code ${code}`);
    } catch {
      toast.success(`Coupon code: ${code}`);
    }
  };

  const displayCategories =
    categories.length > 0
      ? categories.slice(0, 7).map((cat) => ({
          label: cat.name,
          to: `/shop?category=${encodeURIComponent(cat.name)}`,
          Icon: pickCategoryIcon(cat.name),
        }))
      : [
          { label: "Bowls", to: "/shop?keyword=bowl", Icon: Utensils },
          { label: "Vases", to: "/shop?keyword=vase", Icon: Flower2 },
          { label: "Mugs", to: "/shop?keyword=mug", Icon: Coffee },
          { label: "Tableware", to: "/shop?keyword=plate", Icon: Layers },
          { label: "Candles", to: "/shop?keyword=candle", Icon: Flame },
          { label: "Lighting", to: "/shop?keyword=lamp", Icon: Lamp },
          { label: "Best Sellers", to: "/shop?sort=-ratings", Icon: Sparkles },
        ];

  return (
    <Layout>
      {/* Editorial Hero Banner */}
      <section className="relative bg-linen overflow-hidden">
        <img
          src="/hero-ceramics.jpg"
          alt="Handcrafted Claydraft ceramic collection in warm daylight"
          onError={(e) => {
            e.currentTarget.src = "/Slider_2.jpg";
          }}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        {/* Soft ivory horizontal wash so serif text remains calm and legible */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(248,246,242,0.96) 0%, rgba(248,246,242,0.88) 38%, rgba(248,246,242,0.22) 72%, rgba(248,246,242,0.06) 100%)",
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-28 sm:pt-24 sm:pb-32 lg:pt-28 lg:pb-36">
          <div className="max-w-md">
            <p className="eyebrow">Intentional Living, Natural Beauty</p>
            <h1 className="font-serif text-5xl sm:text-6xl leading-[1.04] text-ink font-normal mt-4">
              A softer
              <br />
              way to live
            </h1>
            <p className="text-sm leading-6 text-muted mt-5 max-w-xs">
              Thoughtfully shaped stoneware pieces that bring warmth and calm to
              every day.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/shop" className="btn-olive">
                Shop The Home
              </Link>
              <Link to="/about" className="btn-outline bg-cream/70">
                Our Story
              </Link>
            </div>

            {/* Subtle inline hero badges */}
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-[9px] uppercase tracking-[0.16em] text-muted">
              <span className="inline-flex items-center gap-1.5">
                <Leaf size={12} strokeWidth={1.5} className="text-olive" />
                Natural Clay
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={12} strokeWidth={1.5} className="text-olive" />
                Small Batch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} strokeWidth={1.5} className="text-olive" />
                Kiln Fired
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Elevated Category Icon Strip overlapping the bottom of the hero */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 -mt-14">
        <div className="bg-surface border border-line shadow-[0_10px_30px_rgba(38,37,34,0.05)] overflow-x-auto">
          <div className="grid grid-flow-col auto-cols-[minmax(112px,1fr)] divide-x divide-line">
            {displayCategories.map(({ label, to, Icon }) => (
              <Link
                key={label}
                to={to}
                className="flex flex-col items-center justify-center gap-2.5 py-6 px-3 text-ink/80 hover:bg-linen/60 hover:text-olive transition-colors"
              >
                <Icon size={24} strokeWidth={1.2} />
                <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-center whitespace-nowrap">
                  {label}
                </span>
              </Link>
            ))}
            <Link
              to="/shop"
              className="flex flex-col items-center justify-center gap-2.5 py-6 px-3 text-ink/80 hover:bg-linen/60 hover:text-olive transition-colors"
            >
              <ArrowRight size={24} strokeWidth={1.2} />
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-center whitespace-nowrap">
                View All
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* Best Sellers Product Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20">
        <div className="flex items-center justify-between mb-7">
          <h2 className="section-title">Best Sellers</h2>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.18em] text-ink hover:text-olive transition-colors"
          >
            View All
            <ArrowRight size={13} strokeWidth={1.5} />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="animate-pulse">
                <div className="aspect-square bg-sand/70" />
                <div className="h-3 bg-sand/70 mt-3 w-3/4" />
                <div className="h-2.5 bg-sand/60 mt-2 w-1/2" />
              </div>
            ))}
          </div>
        ) : products.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <div className="bg-surface border border-line p-10 text-center">
            <p className="font-serif text-2xl text-ink">
              Our shelves are being fired
            </p>
            <p className="text-xs text-muted mt-2">
              No products have been added yet. Add pieces from the Admin panel to
              populate this storefront.
            </p>
            <Link to="/shop" className="btn-outline mt-5">
              Browse Catalog
            </Link>
          </div>
        )}
      </section>

      {/* Editorial Story Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20">
        <div className="relative bg-linen border border-line overflow-hidden min-h-[280px] sm:min-h-[320px] flex items-center">
          <img
            src="/story-living.jpg"
            alt="Quiet ceramic styling on a natural oak table"
            onError={(e) => {
              e.currentTarget.src = "/Slider_1.jpg";
            }}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(248,246,242,0.95) 0%, rgba(248,246,242,0.82) 40%, rgba(248,246,242,0.12) 78%)",
            }}
          />
          <div className="relative px-7 sm:px-12 py-12 max-w-md">
            <p className="eyebrow">Room Story</p>
            <h2 className="font-serif text-3xl sm:text-4xl leading-[1.12] text-ink mt-2.5">
              Quiet spaces.
              <br />
              Meaningful moments.
            </h2>
            <p className="text-xs sm:text-sm leading-6 text-muted mt-4">
              From morning coffee to slow evenings, our pieces are shaped to
              ground your home and elevate the everyday.
            </p>
            <Link
              to="/about"
              className="inline-flex items-center gap-2 mt-6 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink hover:text-olive transition-colors"
            >
              Explore Our Story
              <ArrowRight size={13} strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>

      {/* The Claydraft Promise 4-column strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20">
        <div className="flex items-center gap-4 mb-10">
          <span className="h-px flex-1 bg-line" />
          <h2 className="section-title whitespace-nowrap">
            The Claydraft Promise
          </h2>
          <span className="h-px flex-1 bg-line" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-line">
          {PROMISE_ITEMS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="py-6 sm:py-2 sm:px-6 first:sm:pl-0 last:sm:pr-0 flex items-start gap-3.5">
              <Icon size={22} strokeWidth={1.25} className="text-olive shrink-0 mt-0.5" />
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink">
                  {title}
                </h3>
                <p className="text-xs leading-5 text-muted mt-1.5">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Live Public Offers / Coupons Strip (backend-connected editorial band) */}
      <section
        id="offers"
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20"
      >
        <div className="border-t border-b border-line py-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <span className="eyebrow shrink-0 flex items-center gap-2">
              <Tag size={13} strokeWidth={1.5} className="text-olive" />
              Active Offers
            </span>
            {publicCoupons.length > 0 ? (
              <div className="flex flex-wrap items-center justify-center md:justify-end gap-4">
                {publicCoupons.map((coupon) => (
                  <button
                    key={coupon.code}
                    type="button"
                    onClick={() => copyCoupon(coupon.code)}
                    className="group inline-flex items-center gap-3 border border-line bg-surface px-4 py-2.5 text-left transition-colors hover:border-olive"
                  >
                    <div>
                      <span className="font-serif text-lg tracking-[0.12em] text-ink block leading-none">
                        {coupon.code}
                      </span>
                      <span className="text-[10px] text-muted block mt-1">
                        {coupon.discountType === "percentage"
                          ? `${coupon.discountValue}% off`
                          : `₹${coupon.discountValue} off`}
                        {coupon.minOrderAmount > 0
                          ? ` on ₹${coupon.minOrderAmount}+`
                          : ""}
                        {` · Till ${formatDate(coupon.expiresAt)}`}
                      </span>
                    </div>
                    <Copy
                      size={14}
                      strokeWidth={1.5}
                      className="text-muted group-hover:text-olive shrink-0"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted text-center md:text-right">
                Sign in to view personal coupons or check back soon for seasonal
                studio offers.
              </p>
            )}
          </div>
        </div>
      </section>
    </Layout>
  );
}
