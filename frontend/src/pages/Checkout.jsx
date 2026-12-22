import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, MapPin, Tag } from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";
import { useStore } from "../context/useStore";
import {
  apiFetch,
  createIdempotencyKey,
  formatPrice,
  getProductImage,
} from "../lib/api";

const EMPTY_ADDRESS = {
  fullName: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  phoneNo: "",
};

// Checkout page wired to saved addresses, coupon preview, COD/Pending payment, and idempotent order creation
export default function Checkout() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, cart, clearCart } = useStore();
  const idempotencyKeyRef = useRef(createIdempotencyKey());

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [newAddress, setNewAddress] = useState(EMPTY_ADDRESS);
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [couponCode, setCouponCode] = useState(searchParams.get("coupon") || "");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch("/addresses")
      .then((data) => {
        if (!active) return;
        const list = data.addresses || [];
        setAddresses(list);
        const defaultAddr = list.find((a) => a.isDefault) || list[0];
        if (defaultAddr) {
          setSelectedAddressId(defaultAddr._id);
        } else {
          setShowNewAddress(true);
        }
      })
      .catch(() => {
        if (active) setShowNewAddress(true);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const prefilled = searchParams.get("coupon");
    if (prefilled && user && cart.subtotal > 0) {
      apiFetch("/coupon/apply", {
        method: "POST",
        body: { code: prefilled, orderAmount: cart.subtotal },
      })
        .then((data) => setAppliedCoupon(data))
        .catch(() => setAppliedCoupon(null));
    }
  }, [searchParams, user, cart.subtotal]);

  // Apply coupon discount preview on checkout page
  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    try {
      const data = await apiFetch("/coupon/apply", {
        method: "POST",
        body: { code: couponCode.trim(), orderAmount: cart.subtotal },
      });
      setAppliedCoupon(data);
      toast.success(`Applied ${data.coupon.code}`);
    } catch (err) {
      setAppliedCoupon(null);
      toast.error(err.message);
    }
  };

  // Save a new shipping address inline during checkout
  const handleSaveAddress = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch("/addresses", {
        method: "POST",
        body: { ...newAddress, isDefault: addresses.length === 0 },
      });
      const list = data.addresses || [];
      setAddresses(list);
      setSelectedAddressId(list[list.length - 1]?._id || "");
      setNewAddress(EMPTY_ADDRESS);
      setShowNewAddress(false);
      toast.success("Address saved");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Submit the order using server-verified pricing and an idempotency key
  const handlePlaceOrder = async () => {
    const chosen = addresses.find((a) => a._id === selectedAddressId);
    if (!chosen) {
      toast.error("Please select or save a shipping address");
      return;
    }

    setPlacing(true);
    try {
      const orderItems = cart.items.map(({ product, quantity }) => ({
        product: product._id,
        quantity,
        image: getProductImage(product),
      }));

      await apiFetch("/new/order", {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKeyRef.current },
        body: {
          shippingAddress: {
            address: chosen.address,
            city: chosen.city,
            state: chosen.state,
            pincode: chosen.pincode,
            phoneNo: chosen.phoneNo,
          },
          orderItems,
          paymentInfo: {
            id: `${paymentMethod.toLowerCase()}-${Date.now()}`,
            status: paymentMethod,
          },
          ...(appliedCoupon?.coupon?.code
            ? { couponCode: appliedCoupon.coupon.code }
            : {}),
        },
      });

      await clearCart();
      toast.success("Order placed successfully");
      navigate("/account?tab=orders");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPlacing(false);
    }
  };

  if (!user) {
    return (
      <Layout>
        <div className="max-w-lg mx-auto px-4 py-24 text-center">
          <h1 className="font-serif text-4xl text-ink">Sign in to Checkout</h1>
          <Link to="/login" className="btn-olive mt-6">
            Sign In
          </Link>
        </div>
      </Layout>
    );
  }

  if (cart.items.length === 0) {
    return (
      <Layout>
        <div className="max-w-lg mx-auto px-4 py-24 text-center">
          <h1 className="font-serif text-4xl text-ink">Nothing to Checkout</h1>
          <p className="text-sm text-muted mt-2">
            Add ceramic pieces to your cart before placing an order.
          </p>
          <Link to="/shop" className="btn-olive mt-6">
            Browse Shop
          </Link>
        </div>
      </Layout>
    );
  }

  const discount = appliedCoupon ? appliedCoupon.discount : 0;
  const totalPreview = Math.max(0, cart.subtotal - discount);

  return (
    <Layout>
      <section className="bg-linen border-b border-line py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <p className="eyebrow">Checkout</p>
          <h1 className="font-serif text-4xl sm:text-5xl text-ink mt-2">
            Complete Your Order
          </h1>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Shipping & payment steps */}
        <div className="lg:col-span-7 space-y-8">
          {/* Shipping Address */}
          <div className="bg-surface border border-line p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="section-title flex items-center gap-2">
                <MapPin size={14} className="text-olive" />
                Shipping Address
              </h2>
              <button
                type="button"
                onClick={() => setShowNewAddress((prev) => !prev)}
                className="text-[10px] uppercase tracking-[0.16em] text-olive hover:underline"
              >
                {showNewAddress ? "Cancel" : "+ Add New"}
              </button>
            </div>

            {addresses.length > 0 && (
              <div className="space-y-3 mb-4">
                {addresses.map((addr) => {
                  const selected = addr._id === selectedAddressId;
                  return (
                    <button
                      key={addr._id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr._id)}
                      className={`w-full text-left border p-4 transition-colors flex items-start justify-between gap-3 ${
                        selected
                          ? "border-olive bg-linen/60"
                          : "border-line hover:border-olive/50"
                      }`}
                    >
                      <div className="text-xs leading-5">
                        <p className="font-semibold text-ink">
                          {addr.fullName || user.name}
                          {addr.isDefault && (
                            <span className="ml-2 text-[9px] uppercase tracking-[0.14em] text-olive">
                              Default
                            </span>
                          )}
                        </p>
                        <p className="text-muted mt-0.5">
                          {addr.address}, {addr.city}, {addr.state} — {addr.pincode}
                        </p>
                        <p className="text-muted">Phone: {addr.phoneNo}</p>
                      </div>
                      {selected && <Check size={16} className="text-olive shrink-0 mt-1" />}
                    </button>
                  );
                })}
              </div>
            )}

            {showNewAddress && (
              <form
                onSubmit={handleSaveAddress}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-line"
              >
                <input
                  required
                  placeholder="Full name"
                  value={newAddress.fullName}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, fullName: e.target.value })
                  }
                  className="field-input sm:col-span-2"
                />
                <input
                  required
                  placeholder="Street address"
                  value={newAddress.address}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, address: e.target.value })
                  }
                  className="field-input sm:col-span-2"
                />
                <input
                  required
                  placeholder="City"
                  value={newAddress.city}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, city: e.target.value })
                  }
                  className="field-input"
                />
                <input
                  required
                  placeholder="State"
                  value={newAddress.state}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, state: e.target.value })
                  }
                  className="field-input"
                />
                <input
                  required
                  placeholder="Pincode"
                  value={newAddress.pincode}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, pincode: e.target.value })
                  }
                  className="field-input"
                />
                <input
                  required
                  placeholder="Phone number"
                  value={newAddress.phoneNo}
                  onChange={(e) =>
                    setNewAddress({ ...newAddress, phoneNo: e.target.value })
                  }
                  className="field-input"
                />
                <button type="submit" className="btn-outline sm:col-span-2">
                  Save Address
                </button>
              </form>
            )}
          </div>

          {/* Payment Method */}
          <div className="bg-surface border border-line p-6 space-y-3">
            <h2 className="section-title mb-4">Payment Method</h2>
            {[
              {
                value: "COD",
                title: "Cash on Delivery",
                desc: "Pay in cash or UPI when your ceramic parcel arrives.",
              },
              {
                value: "Pending",
                title: "Online Payment (Pending Verification)",
                desc: "Reserves your order while online payment gateway verification is connected.",
              },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setPaymentMethod(option.value)}
                className={`w-full text-left border p-4 flex items-center justify-between gap-4 transition-colors ${
                  paymentMethod === option.value
                    ? "border-olive bg-linen/60"
                    : "border-line hover:border-olive/50"
                }`}
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink">
                    {option.title}
                  </p>
                  <p className="text-[11px] text-muted mt-1">{option.desc}</p>
                </div>
                {paymentMethod === option.value && (
                  <Check size={16} className="text-olive shrink-0" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Summary & Place Order */}
        <aside className="lg:col-span-5">
          <div className="bg-surface border border-line p-6 space-y-5 sticky top-28">
            <h2 className="section-title">Order Summary</h2>

            <div className="divide-y divide-line max-h-64 overflow-y-auto pr-1">
              {cart.items.map(({ product, quantity }) => (
                <div key={product._id} className="py-3 flex items-center gap-3">
                  <img
                    src={getProductImage(product)}
                    alt={product.name}
                    className="w-12 h-12 object-cover bg-linen border border-line shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-ink truncate">
                      {product.name}
                    </p>
                    <p className="text-[11px] text-muted">Qty: {quantity}</p>
                  </div>
                  <p className="text-xs font-medium text-ink">
                    {formatPrice(product.price * quantity)}
                  </p>
                </div>
              ))}
            </div>

            <form onSubmit={handleApplyCoupon} className="flex gap-2 pt-3 border-t border-line">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Coupon code"
                className="field-input uppercase"
              />
              <button type="submit" className="btn-outline px-4 shrink-0">
                <Tag size={13} />
                Apply
              </button>
            </form>

            <div className="border-t border-line pt-4 space-y-2 text-xs">
              <div className="flex justify-between text-muted">
                <span>Subtotal</span>
                <span className="text-ink">{formatPrice(cart.subtotal)}</span>
              </div>
              {appliedCoupon && (
                <div className="flex justify-between text-olive">
                  <span>Coupon ({appliedCoupon.coupon.code})</span>
                  <span>-{formatPrice(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-muted">
                <span>Tax &amp; Shipping</span>
                <span>Server calculated</span>
              </div>
            </div>

            <div className="border-t border-line pt-4 flex justify-between items-center">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em]">
                Total
              </span>
              <span className="text-xl font-medium text-ink">
                {formatPrice(totalPreview)}
              </span>
            </div>

            <button
              type="button"
              disabled={placing || cart.hasStockIssues}
              onClick={handlePlaceOrder}
              className="btn-olive w-full"
            >
              {placing ? "Placing Order..." : "Place Order"}
            </button>
          </div>
        </aside>
      </div>
    </Layout>
  );
}
