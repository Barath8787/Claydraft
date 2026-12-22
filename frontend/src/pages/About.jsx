import { Link } from "react-router-dom";
import { ArrowRight, Globe, Heart, Leaf, ShieldCheck } from "lucide-react";
import Layout from "../Components/Layout";

const VALUES = [
  {
    icon: Leaf,
    title: "Raw Materials",
    text: "Responsibly sourced stoneware and mineral glazes free from harsh finishes.",
  },
  {
    icon: Heart,
    title: "Small-Batch Craft",
    text: "Every piece is shaped, trimmed, and glazed in quiet limited runs.",
  },
  {
    icon: Globe,
    title: "Mindful Dispatch",
    text: "Packed thoughtfully to protect delicate ceramics with minimal waste.",
  },
  {
    icon: ShieldCheck,
    title: "Built For Daily Rituals",
    text: "High-fired durability designed to age gracefully on your table.",
  },
];

// Editorial About page matching Claydraft's calm ivory and olive design system
export default function About() {
  return (
    <Layout>
      <section className="relative bg-linen border-b border-line overflow-hidden">
        <img
          src="/story-living.jpg"
          alt="Claydraft studio ceramics"
          onError={(e) => {
            e.currentTarget.src = "/Slider_1.jpg";
          }}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(248,246,242,0.96) 0%, rgba(248,246,242,0.82) 48%, rgba(248,246,242,0.18) 100%)",
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 sm:py-28">
          <p className="eyebrow">Our Story</p>
          <h1 className="font-serif text-5xl sm:text-6xl text-ink mt-3 max-w-lg leading-[1.06]">
            Shaped by hand, meant for quiet living.
          </h1>
          <p className="text-sm leading-7 text-muted mt-5 max-w-md">
            Claydraft began with a simple idea: everyday objects should feel calm
            to hold, honest in texture, and timeless in your home.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div className="bg-linen border border-line overflow-hidden aspect-[4/3]">
          <img
            src="/Slider_1.jpg"
            alt="Collection of glazed stoneware bowls"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="space-y-5 max-w-lg">
          <p className="eyebrow">The Studio</p>
          <h2 className="font-serif text-4xl text-ink leading-tight">
            Where warm earth meets modern simplicity.
          </h2>
          <p className="text-sm leading-7 text-muted">
            Each bowl, mug, and vessel moves slowly from wet clay to bisque and
            glaze firing. Subtle variations in speckle and tone are not flaws —
            they are the quiet signature of handmade stoneware.
          </p>
          <Link to="/shop" className="btn-olive mt-2">
            Explore Collection
            <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-line bg-surface divide-y sm:divide-y-0 sm:divide-x divide-line">
          {VALUES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="p-7">
              <Icon size={22} strokeWidth={1.25} className="text-olive" />
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.15em] text-ink mt-4">
                {title}
              </h3>
              <p className="text-xs leading-6 text-muted mt-2">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </Layout>
  );
}
