import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Copy,
  Heart,
  LogOut,
  MapPin,
  Package,
  Tag,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";
import ProductCard from "../Components/ProductCard";
import { useStore } from "../context/useStore";
import { apiFetch, formatDate, formatPrice } from "../lib/api";

const TABS = [
  { id: "orders", label: "Orders", Icon: Package },
  { id: "profile", label: "Profile", Icon: UserIcon },
  { id: "addresses", label: "Addresses", Icon: MapPin },
  { id: "wishlist", label: "Wishlist", Icon: Heart },
  { id: "coupons", label: "My Coupons", Icon: Tag },
];

const EMPTY_ADDRESS = {
  fullName: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  phoneNo: "",
};

// Customer account portal with orders, profile/password, addresses, wishlist, and personal coupons
export default function Account() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") || "orders";

  const { user, setUser, authLoading, logout, wishlist } = useStore();
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [myCoupons, setMyCoupons] = useState([]);
  const [profileForm, setProfileForm] = useState({ name: null, email: null });
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [newAddress, setNewAddress] = useState(EMPTY_ADDRESS);
  const [returnReasonByOrder, setReturnReasonByOrder] = useState({});

  const loadOrders = useCallback(async () => {
    const data = await apiFetch("/orders/user");
    setOrders(data.orders || []);
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const endpoint =
      activeTab === "orders"
        ? "/orders/user"
        : activeTab === "addresses"
          ? "/addresses"
          : activeTab === "coupons"
            ? "/coupons/my"
            : null;
    if (!endpoint) return;

    apiFetch(endpoint)
      .then((data) => {
        if (!active) return;
        if (activeTab === "orders") setOrders(data.orders || []);
        if (activeTab === "addresses") setAddresses(data.addresses || []);
        if (activeTab === "coupons") setMyCoupons(data.coupons || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [user, activeTab]);

  // Cancel a processing order and refresh order list
  const handleCancelOrder = async (orderId) => {
    try {
      await apiFetch(`/order/${orderId}/cancel`, { method: "PUT" });
      toast.success("Order cancelled");
      await loadOrders();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Submit a return request for a delivered order
  const handleReturnOrder = async (orderId) => {
    const reason = (returnReasonByOrder[orderId] || "").trim();
    if (!reason) {
      toast.error("Please enter a reason for return");
      return;
    }
    try {
      await apiFetch(`/order/${orderId}/return`, {
        method: "POST",
        body: { reason },
      });
      toast.success("Return request submitted");
      setReturnReasonByOrder((prev) => ({ ...prev, [orderId]: "" }));
      await loadOrders();
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Update user name and email
  const handleProfileSave = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch("/Profile/update", {
        method: "PUT",
        body: {
          name: profileForm.name ?? user.name,
          email: profileForm.email ?? user.email,
        },
      });
      setUser(data.user);
      setProfileForm({ name: null, email: null });
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Update user password (backend issues a fresh cookie automatically)
  const handlePasswordSave = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/updateUserPassword", {
        method: "PUT",
        body: passwordForm,
      });
      setPasswordForm({ oldPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Password updated");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Add a new saved shipping address
  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      const data = await apiFetch("/addresses", {
        method: "POST",
        body: newAddress,
      });
      setAddresses(data.addresses || []);
      setNewAddress(EMPTY_ADDRESS);
      toast.success("Address added");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Promote an address to default
  const handleSetDefaultAddress = async (id) => {
    try {
      const data = await apiFetch(`/addresses/${id}/default`, {
        method: "PATCH",
      });
      setAddresses(data.addresses || []);
      toast.success("Default address updated");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Delete a saved address
  const handleDeleteAddress = async (id) => {
    try {
      const data = await apiFetch(`/addresses/${id}`, { method: "DELETE" });
      setAddresses(data.addresses || []);
      toast.success("Address deleted");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Sign out and return to home page
  const handleLogout = async () => {
    await logout();
    toast.success("Logged out");
    navigate("/");
  };

  // Permanently delete the user's own account
  const handleDeleteAccount = async () => {
    if (!window.confirm("Delete your Claydraft account permanently?")) return;
    try {
      await apiFetch("/me", { method: "DELETE" });
      await logout();
      toast.success("Account deleted");
      navigate("/");
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (authLoading) {
    return (
      <Layout>
        <div className="max-w-5xl mx-auto px-4 py-24 text-center text-sm text-muted">
          Loading account...
        </div>
      </Layout>
    );
  }

  if (!user) {
    return (
      <Layout>
        <div className="max-w-md mx-auto px-4 py-24 text-center">
          <h1 className="font-serif text-4xl text-ink">Your Account</h1>
          <p className="text-sm text-muted mt-2">
            Sign in to view your orders, saved addresses, wishlist, and coupons.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link to="/login" className="btn-olive">
              Sign In
            </Link>
            <Link to="/register" className="btn-outline">
              Register
            </Link>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <section className="bg-linen border-b border-line py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Account</p>
            <h1 className="font-serif text-4xl sm:text-5xl text-ink mt-2">
              Hello, {user.name}
            </h1>
          </div>
          <button type="button" onClick={handleLogout} className="btn-outline py-2.5">
            <LogOut size={14} strokeWidth={1.5} />
            Sign Out
          </button>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar tabs */}
        <aside className="lg:col-span-3">
          <nav className="bg-surface border border-line divide-y divide-line">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSearchParams({ tab: id })}
                className={`w-full px-5 py-3.5 text-left flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] transition-colors ${
                  activeTab === id
                    ? "bg-olive text-cream"
                    : "text-ink/80 hover:bg-linen"
                }`}
              >
                <Icon size={15} strokeWidth={1.5} />
                {label}
              </button>
            ))}
          </nav>
        </aside>

        {/* Active tab content */}
        <div className="lg:col-span-9">
          {activeTab === "orders" && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="bg-surface border border-line p-12 text-center">
                  <p className="font-serif text-3xl text-ink">No orders yet</p>
                  <p className="text-xs text-muted mt-2">
                    Your placed ceramic orders will appear here.
                  </p>
                  <Link to="/shop" className="btn-olive mt-6">
                    Start Shopping
                  </Link>
                </div>
              ) : (
                orders.map((order) => (
                  <div key={order._id} className="bg-surface border border-line p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
                          Order #{order._id.slice(-8).toUpperCase()} &bull; {formatDate(order.createdAt)}
                        </p>
                        <p className="text-sm font-medium text-ink mt-1">
                          {formatPrice(order.totalPrice)} &bull; {order.paymentInfo?.status}
                        </p>
                      </div>
                      <span className="px-3 py-1 bg-linen border border-line text-[10px] uppercase tracking-[0.16em] text-olive font-medium">
                        {order.orderStatus}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs text-muted">
                      {order.orderItems.map((item, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span className="text-ink">
                            {item.name} &times; {item.quantity}
                          </span>
                          <span>{formatPrice(item.price * item.quantity)}</span>
                        </div>
                      ))}
                      {order.discountPrice > 0 && (
                        <div className="flex justify-between text-olive">
                          <span>Coupon ({order.coupon?.code})</span>
                          <span>-{formatPrice(order.discountPrice)}</span>
                        </div>
                      )}
                    </div>

                    {/* User cancel or return actions */}
                    {order.orderStatus === "Processing" && (
                      <div className="pt-3 border-t border-line flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order._id)}
                          className="btn-outline py-2 text-danger hover:border-danger hover:text-danger"
                        >
                          Cancel Order
                        </button>
                      </div>
                    )}

                    {order.orderStatus === "Delivered" && (
                      <div className="pt-3 border-t border-line">
                        {order.returnRequest?.status &&
                        order.returnRequest.status !== "None" ? (
                          <p className="text-xs text-olive">
                            Return status: <strong>{order.returnRequest.status}</strong> —{" "}
                            {order.returnRequest.reason}
                          </p>
                        ) : (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={returnReasonByOrder[order._id] || ""}
                              onChange={(e) =>
                                setReturnReasonByOrder((prev) => ({
                                  ...prev,
                                  [order._id]: e.target.value,
                                }))
                              }
                              placeholder="Reason for return (within 7 days of delivery)"
                              className="field-input"
                            />
                            <button
                              type="button"
                              onClick={() => handleReturnOrder(order._id)}
                              className="btn-outline shrink-0"
                            >
                              Request Return
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "profile" && (
            <div className="space-y-6">
              <form
                onSubmit={handleProfileSave}
                className="bg-surface border border-line p-6 space-y-4"
              >
                <h2 className="section-title">Profile Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <input
                    required
                    value={profileForm.name ?? user.name}
                    onChange={(e) =>
                      setProfileForm({
                        name: e.target.value,
                        email: profileForm.email ?? user.email,
                      })
                    }
                    placeholder="Full name"
                    className="field-input"
                  />
                  <input
                    required
                    type="email"
                    value={profileForm.email ?? user.email}
                    onChange={(e) =>
                      setProfileForm({
                        name: profileForm.name ?? user.name,
                        email: e.target.value,
                      })
                    }
                    placeholder="Email address"
                    className="field-input"
                  />
                </div>
                <button type="submit" className="btn-olive">
                  Save Profile
                </button>
              </form>

              <form
                onSubmit={handlePasswordSave}
                className="bg-surface border border-line p-6 space-y-4"
              >
                <h2 className="section-title">Change Password</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input
                    type="password"
                    required
                    placeholder="Current password"
                    value={passwordForm.oldPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, oldPassword: e.target.value })
                    }
                    className="field-input"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="New password"
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                    }
                    className="field-input"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Confirm password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm({
                        ...passwordForm,
                        confirmPassword: e.target.value,
                      })
                    }
                    className="field-input"
                  />
                </div>
                <button type="submit" className="btn-outline">
                  Update Password
                </button>
              </form>

              <div className="bg-surface border border-line p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="section-title text-danger">Delete Account</h2>
                  <p className="text-xs text-muted mt-1">
                    Permanently removes your account, cart, and saved addresses.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="btn-outline text-danger border-danger/40 hover:border-danger hover:text-danger shrink-0"
                >
                  Delete Account
                </button>
              </div>
            </div>
          )}

          {activeTab === "addresses" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {addresses.map((addr) => (
                  <div
                    key={addr._id}
                    className="bg-surface border border-line p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="text-xs leading-6">
                      <p className="font-semibold text-ink">
                        {addr.fullName || user.name}
                        {addr.isDefault && (
                          <span className="ml-2 text-[9px] uppercase tracking-[0.14em] text-olive">
                            Default
                          </span>
                        )}
                      </p>
                      <p className="text-muted">{addr.address}</p>
                      <p className="text-muted">
                        {addr.city}, {addr.state} — {addr.pincode}
                      </p>
                      <p className="text-muted">Phone: {addr.phoneNo}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-line">
                      {!addr.isDefault ? (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddress(addr._id)}
                          className="text-[10px] uppercase tracking-[0.16em] text-olive hover:underline"
                        >
                          Set Default
                        </button>
                      ) : (
                        <span className="text-[10px] uppercase tracking-[0.16em] text-muted">
                          Primary
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr._id)}
                        aria-label="Delete address"
                        className="text-muted hover:text-danger p-1"
                      >
                        <Trash2 size={14} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddAddress}
                className="bg-surface border border-line p-6 grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <h2 className="section-title sm:col-span-2 mb-1">
                  Add New Address
                </h2>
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
                <button type="submit" className="btn-olive sm:col-span-2">
                  Save Address
                </button>
              </form>
            </div>
          )}

          {activeTab === "wishlist" &&
            (wishlist.length === 0 ? (
              <div className="bg-surface border border-line p-12 text-center">
                <p className="font-serif text-3xl text-ink">No saved pieces</p>
                <p className="text-xs text-muted mt-2">
                  Tap the heart icon on any piece to save it here.
                </p>
                <Link to="/shop" className="btn-olive mt-6">
                  Explore Shop
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                {wishlist.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </div>
            ))}

          {activeTab === "coupons" &&
            (myCoupons.length === 0 ? (
              <div className="bg-surface border border-line p-12 text-center">
                <p className="font-serif text-3xl text-ink">
                  No coupons available
                </p>
                <p className="text-xs text-muted mt-2">
                  Personal rewards and seasonal offers will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myCoupons.map((coupon) => (
                  <div
                    key={coupon.code}
                    className="bg-surface border border-line p-5 flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-serif text-2xl tracking-[0.12em] text-ink">
                          {coupon.code}
                        </span>
                        {coupon.isPersonal && (
                          <span className="px-2 py-0.5 bg-olive text-cream text-[9px] uppercase tracking-[0.14em]">
                            Personal
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted mt-1">
                        {coupon.description ||
                          (coupon.discountType === "percentage"
                            ? `${coupon.discountValue}% off your order`
                            : `₹${coupon.discountValue} off your order`)}
                      </p>
                      <p className="text-[11px] text-muted mt-1">
                        Valid till {formatDate(coupon.expiresAt)} &bull;{" "}
                        {coupon.remainingUsesForYou} use(s) left
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(coupon.code);
                        toast.success(`Copied ${coupon.code}`);
                      }}
                      className="btn-outline px-3 py-2 shrink-0"
                    >
                      <Copy size={13} />
                      Copy
                    </button>
                  </div>
                ))}
              </div>
            ))}
        </div>
      </div>
    </Layout>
  );
}
