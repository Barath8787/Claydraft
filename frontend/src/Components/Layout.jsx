import Navbar from "./Navbar";
import Footer from "./Footer";

// Shared page shell wrapping every storefront view with Navbar and Footer
export default function Layout({ children }) {
  return (
    <div className="min-h-screen flex flex-col bg-cream text-ink">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
