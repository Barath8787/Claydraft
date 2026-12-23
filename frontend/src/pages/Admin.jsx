import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  FolderPlus,
  Mail,
  Package,
  ShoppingCart,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";
import { useStore } from "../context/useStore";
import { apiFetch, formatDate, formatPrice } from "../lib/api";

const ADMIN_TABS = [
  { id: "stats", label: "Overview", Icon: BarChart3 },
  { id: "products", label: "Products", Icon: Package },
  { id: "orders", label: "Orders", Icon: ShoppingCart },
  { id: "categories", label: "Categories", Icon: FolderPlus },
  { id: "coupons", label: "Coupons", Icon: Tag },
  { id: "users", label: "Users", Icon: Users },
];

const EMPTY_PRODUCT = {
  name: "",
  price: "",
  category: "",
  stock: 10,
  description: "",
};
const MAX_PRODUCT_IMAGES = 5;

const EMPTY_COUPON = {
  code: "",
  description: "",
  discountType: "percentage",
  discountValue: 10,
  minOrderAmount: 0,
  expiresAt: "",
  isPublic: true,
};

// Role-gated admin console connected to all Claydraft admin API endpoints
export default function Admin() {
  const { user, categories: storeCategories, refreshCatalogMeta } = useStore();
  const [tab, setTab] = useState("stats");
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [users, setUsers] = useState([]);

  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [categoryForm, setCategoryForm] = useState({ name: "", description: "" });
  const [couponForm, setCouponForm] = useState(EMPTY_COUPON);
  const [sendEmailMap, setSendEmailMap] = useState({});

  const loadTabData = useCallback(async (activeTab) => {
    try {
      if (activeTab === "stats") {
        const data = await apiFetch("/admin/dashboard/stats");
        setStats(data.stats);
      } else if (activeTab === "products") {
        const data = await apiFetch("/admin/products");
        setProducts(data.products || []);
      } else if (activeTab === "orders") {
        const data = await apiFetch("/admin/orders");
        setOrders(data.orders || []);
      } else if (activeTab === "categories") {
        const data = await apiFetch("/categories");
        setCategories(data.categories || []);
      } else if (activeTab === "coupons") {
        const data = await apiFetch("/admin/coupons");
        setCoupons(data.coupons || []);
      } else if (activeTab === "users") {
        const data = await apiFetch("/admin/getAllUsers");
        setUsers(data.users || []);
      }
    } catch (err) {
      toast.error(err.message);
    }
  }, []);

  useEffect(() => {
    if (user?.role !== "admin") return;
    let active = true;
    const endpoints = {
      stats: "/admin/dashboard/stats",
      products: "/admin/products",
      orders: "/admin/orders",
      categories: "/categories",
      coupons: "/admin/coupons",
      users: "/admin/getAllUsers",
    };
    apiFetch(endpoints[tab])
      .then((data) => {
        if (!active) return;
        if (tab === "stats") setStats(data.stats);
        else if (tab === "products") setProducts(data.products || []);
        else if (tab === "orders") setOrders(data.orders || []);
        else if (tab === "categories") setCategories(data.categories || []);
        else if (tab === "coupons") setCoupons(data.coupons || []);
        else if (tab === "users") setUsers(data.users || []);
      })
      .catch((err) => {
        if (active) toast.error(err.message);
      });
    return () => {
      active = false;
    };
  }, [user, tab]);

  // Upload selected image files to Cloudinary and store returned { public_id, url }
  const handleImageUpload = async (e) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    if (selected.length === 0) return;

    const remainingSlots = MAX_PRODUCT_IMAGES - uploadedImages.length;
    if (remainingSlots <= 0) {
      toast.error(`Maximum ${MAX_PRODUCT_IMAGES} images per product`);
      return;
    }

    const filesToUpload = selected.slice(0, remainingSlots);
    const formData = new FormData();
    filesToUpload.forEach((file) => formData.append("images", file));

    setUploadingImages(true);
    try {
      const data = await apiFetch("/admin/upload", {
        method: "POST",
        body: formData,
      });
      setUploadedImages((prev) => [...prev, ...(data.images || [])]);
      toast.success(`${data.images?.length || 0} image(s) uploaded`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingImages(false);
    }
  };

  // Remove a staged uploaded image from preview and Cloudinary
  const handleRemoveUploadedImage = async (publicId) => {
    setUploadedImages((prev) =>
      prev.filter((img) => img.public_id !== publicId),
    );
    try {
      await apiFetch("/admin/upload", {
        method: "DELETE",
        body: { publicId },
      });
    } catch {
      // Preview is already removed; ignore cleanup error
    }
  };

  // Create a new product in the catalog
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: productForm.name.trim(),
        price: Number(productForm.price),
        category: productForm.category.trim(),
        stock: Number(productForm.stock),
        description: productForm.description.trim(),
        images: uploadedImages,
      };
      await apiFetch("/admin/product/create", { method: "POST", body: payload });
      setProductForm(EMPTY_PRODUCT);
      setUploadedImages([]);
      toast.success("Product created");
      await loadTabData("products");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Delete a catalog product
  const handleDeleteProduct = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    try {
      await apiFetch(`/admin/product/${id}`, { method: "DELETE" });
      toast.success("Product deleted");
      await loadTabData("products");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Advance order status along the backend's allowed transitions
  const handleOrderStatus = async (orderId, status) => {
    try {
      await apiFetch(`/admin/order/${orderId}`, {
        method: "PUT",
        body: { status },
      });
      toast.success(`Order marked ${status}`);
      await loadTabData("orders");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Process a customer's return request
  const handleReturnStatus = async (orderId, status) => {
    try {
      await apiFetch(`/admin/order/${orderId}/return`, {
        method: "PUT",
        body: { status },
      });
      toast.success(`Return marked ${status}`);
      await loadTabData("orders");
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Create a category and refresh global storefront categories
  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/category", { method: "POST", body: categoryForm });
      setCategoryForm({ name: "", description: "" });
      toast.success("Category created");
      await Promise.all([loadTabData("categories"), refreshCatalogMeta()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Delete an unused category
  const handleDeleteCategory = async (id) => {
    try {
      await apiFetch(`/admin/category/${id}`, { method: "DELETE" });
      toast.success("Category deleted");
      await Promise.all([loadTabData("categories"), refreshCatalogMeta()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Create a public or private coupon
  const handleCreateCoupon = async (e) => {
    e.preventDefault();
    try {
      await apiFetch("/admin/coupon", {
        method: "POST",
        body: {
          ...couponForm,
          discountValue: Number(couponForm.discountValue),
          minOrderAmount: Number(couponForm.minOrderAmount),
        },
      });
      setCouponForm(EMPTY_COUPON);
      toast.success("Coupon created");
      await Promise.all([loadTabData("coupons"), refreshCatalogMeta()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Send (and assign if private) a coupon email to specific customer email(s)
  const handleSendCoupon = async (couponId) => {
    const raw = (sendEmailMap[couponId] || "").trim();
    if (!raw) {
      toast.error("Enter comma-separated user email(s)");
      return;
    }
    const emails = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const data = await apiFetch(`/admin/coupon/${couponId}/send`, {
        method: "POST",
        body: { emails },
      });
      toast.success(`Sent to ${data.sentCount} user(s)`);
      setSendEmailMap((prev) => ({ ...prev, [couponId]: "" }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  // Delete a coupon
  const handleDeleteCoupon = async (id) => {
    try {
      await apiFetch(`/admin/coupon/${id}`, { method: "DELETE" });
      toast.success("Coupon deleted");
      await Promise.all([loadTabData("coupons"), refreshCatalogMeta()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!user || user.role !== "admin") {
    return (
      <Layout>
        <div className="max-w-lg mx-auto px-4 py-24 text-center">
          <h1 className="font-serif text-4xl text-ink">Admin Access Only</h1>
          <p className="text-sm text-muted mt-2">
            Sign in with an administrator account to manage the studio store.
          </p>
          <Link to="/" className="btn-olive mt-6">
            Return Home
          </Link>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <section className="bg-linen border-b border-line py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <p className="eyebrow">Studio Console</p>
          <h1 className="font-serif text-4xl text-ink mt-1">Admin Dashboard</h1>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Top tab strip */}
        <div className="flex flex-wrap gap-2 mb-8 border-b border-line pb-4">
          {ADMIN_TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-[10px] uppercase tracking-[0.16em] border transition-colors ${
                tab === id
                  ? "bg-olive text-cream border-olive"
                  : "bg-surface text-ink border-line hover:border-olive"
              }`}
            >
              <Icon size={13} strokeWidth={1.5} />
              {label}
            </button>
          ))}
        </div>

        {/* Analytics Overview */}
        {tab === "stats" && stats && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Total Revenue", value: formatPrice(stats.totalRevenue) },
                { label: "Confirmed (Paid)", value: formatPrice(stats.confirmedRevenue) },
                { label: "Pending / COD", value: formatPrice(stats.pendingCodValue + stats.pendingPaymentValue) },
                { label: "Active Orders", value: stats.activeOrders },
                { label: "Total Orders", value: stats.totalOrders },
                { label: "Products", value: stats.totalProducts },
                { label: "Users", value: stats.totalUsers },
                { label: "Low Stock Items", value: stats.lowStockProducts?.length || 0 },
              ].map((card) => (
                <div key={card.label} className="bg-surface border border-line p-5">
                  <p className="eyebrow">{card.label}</p>
                  <p className="font-serif text-3xl text-ink mt-2">{card.value}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-surface border border-line p-6">
                <h2 className="section-title mb-4">Top Products</h2>
                <div className="divide-y divide-line text-xs">
                  {(stats.topProducts || []).map((p) => (
                    <div key={p._id} className="py-3 flex justify-between">
                      <span className="text-ink font-medium">{p.name}</span>
                      <span className="text-muted">
                        {p.totalSold} sold &bull; {formatPrice(p.revenue)}
                      </span>
                    </div>
                  ))}
                  {(!stats.topProducts || stats.topProducts.length === 0) && (
                    <p className="text-muted py-4">No sales data yet.</p>
                  )}
                </div>
              </div>

              <div className="bg-surface border border-line p-6">
                <h2 className="section-title mb-4">Low Stock Alerts</h2>
                <div className="divide-y divide-line text-xs">
                  {(stats.lowStockProducts || []).map((p) => (
                    <div key={p._id} className="py-3 flex justify-between">
                      <span className="text-ink font-medium">{p.name}</span>
                      <span className="text-danger">{p.stock} left</span>
                    </div>
                  ))}
                  {(!stats.lowStockProducts || stats.lowStockProducts.length === 0) && (
                    <p className="text-muted py-4">All products are well stocked.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Products Tab */}
        {tab === "products" && (
          <div className="space-y-8">
            <form
              onSubmit={handleCreateProduct}
              className="bg-surface border border-line p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              <h2 className="section-title sm:col-span-2 lg:col-span-3 mb-1">
                Add New Product
              </h2>
              <input
                required
                placeholder="Product name"
                value={productForm.name}
                onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                className="field-input"
              />
              <input
                required
                type="number"
                min="0"
                placeholder="Price (₹)"
                value={productForm.price}
                onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                className="field-input"
              />
              <select
                required
                aria-label="Category"
                value={productForm.category}
                onChange={(e) =>
                  setProductForm({ ...productForm, category: e.target.value })
                }
                className="field-input"
              >
                <option value="">
                  {storeCategories.length > 0
                    ? "Select category"
                    : "No categories yet (add in Categories tab)"}
                </option>
                {storeCategories.map((cat) => (
                  <option key={cat._id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                min="0"
                placeholder="Stock"
                value={productForm.stock}
                onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                className="field-input"
              />
              <div className="sm:col-span-2 lg:col-span-2 flex flex-col gap-2">
                <label className="btn-outline w-full sm:w-fit cursor-pointer">
                  <Upload size={14} strokeWidth={1.5} />
                  {uploadingImages
                    ? "Uploading..."
                    : `Upload Images (${uploadedImages.length}/${MAX_PRODUCT_IMAGES})`}
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={
                      uploadingImages ||
                      uploadedImages.length >= MAX_PRODUCT_IMAGES
                    }
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>

                {uploadedImages.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    {uploadedImages.map((img) => (
                      <div
                        key={img.public_id}
                        className="relative w-16 h-16 bg-linen border border-line overflow-hidden"
                      >
                        <img
                          src={img.url}
                          alt="Uploaded preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveUploadedImage(img.public_id)}
                          aria-label="Remove image"
                          className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-ink/80 text-cream flex items-center justify-center hover:bg-danger"
                        >
                          <X size={10} strokeWidth={2} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <textarea
                required
                rows={2}
                placeholder="Description"
                value={productForm.description}
                onChange={(e) =>
                  setProductForm({ ...productForm, description: e.target.value })
                }
                className="field-input sm:col-span-2 lg:col-span-3 resize-none"
              />
              <button
                type="submit"
                disabled={uploadingImages}
                className="btn-olive sm:col-span-2 lg:col-span-1"
              >
                {uploadingImages ? "Wait for Upload..." : "Create Product"}
              </button>
            </form>

            <div className="bg-surface border border-line overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-linen border-b border-line text-[10px] uppercase tracking-[0.16em] text-muted">
                  <tr>
                    <th className="p-4">Name</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Price</th>
                    <th className="p-4">Stock</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {products.map((p) => (
                    <tr key={p._id}>
                      <td className="p-4 font-medium text-ink">{p.name}</td>
                      <td className="p-4 text-muted">{p.category}</td>
                      <td className="p-4 text-ink">{formatPrice(p.price)}</td>
                      <td className="p-4">{p.stock}</td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p._id)}
                          className="text-muted hover:text-danger p-1"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Orders Tab */}
        {tab === "orders" && (
          <div className="space-y-4">
            {orders.map((order) => (
              <div key={order._id} className="bg-surface border border-line p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
                      #{order._id.slice(-8).toUpperCase()} &bull;{" "}
                      {order.user?.name || "Deleted user"} &bull; {formatDate(order.createdAt)}
                    </p>
                    <p className="text-sm font-medium text-ink mt-1">
                      {formatPrice(order.totalPrice)} &bull; {order.orderStatus} &bull;{" "}
                      {order.paymentInfo?.status}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {order.orderStatus === "Processing" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOrderStatus(order._id, "Shipped")}
                          className="btn-olive py-2 px-4"
                        >
                          Mark Shipped
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOrderStatus(order._id, "Cancelled")}
                          className="btn-outline py-2 px-4 text-danger"
                        >
                          Cancel
                        </button>
                      </>
                    )}
                    {order.orderStatus === "Shipped" && (
                      <button
                        type="button"
                        onClick={() => handleOrderStatus(order._id, "Delivered")}
                        className="btn-olive py-2 px-4"
                      >
                        Mark Delivered
                      </button>
                    )}
                  </div>
                </div>

                {order.returnRequest?.status &&
                  order.returnRequest.status !== "None" && (
                    <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-xs">
                      <p className="text-muted">
                        Return: <strong className="text-ink">{order.returnRequest.status}</strong> —{" "}
                        {order.returnRequest.reason}
                      </p>
                      <div className="flex gap-2">
                        {order.returnRequest.status === "Requested" && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleReturnStatus(order._id, "Approved")}
                              className="btn-outline py-1.5 px-3"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReturnStatus(order._id, "Rejected")}
                              className="btn-outline py-1.5 px-3 text-danger"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {order.returnRequest.status === "Approved" && (
                          <button
                            type="button"
                            onClick={() => handleReturnStatus(order._id, "Completed")}
                            className="btn-olive py-1.5 px-3"
                          >
                            Complete &amp; Restock
                          </button>
                        )}
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>
        )}

        {/* Categories Tab */}
        {tab === "categories" && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateCategory}
              className="bg-surface border border-line p-6 flex flex-col sm:flex-row gap-3"
            >
              <input
                required
                placeholder="Category name (e.g. Vases)"
                value={categoryForm.name}
                onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                className="field-input"
              />
              <input
                placeholder="Short description"
                value={categoryForm.description}
                onChange={(e) =>
                  setCategoryForm({ ...categoryForm, description: e.target.value })
                }
                className="field-input"
              />
              <button type="submit" className="btn-olive shrink-0">
                Add Category
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((cat) => (
                <div
                  key={cat._id}
                  className="bg-surface border border-line p-5 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink">
                      {cat.name}
                    </p>
                    <p className="text-[11px] text-muted mt-1">{cat.description || cat.slug}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat._id)}
                    className="text-muted hover:text-danger p-1"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Coupons Tab */}
        {tab === "coupons" && (
          <div className="space-y-8">
            <form
              onSubmit={handleCreateCoupon}
              className="bg-surface border border-line p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              <h2 className="section-title sm:col-span-2 lg:col-span-3 mb-1">
                Create Coupon
              </h2>
              <input
                required
                placeholder="Code (e.g. SAVE10)"
                value={couponForm.code}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })
                }
                className="field-input uppercase"
              />
              <select
                value={couponForm.discountType}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, discountType: e.target.value })
                }
                className="field-input"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed (₹)</option>
              </select>
              <input
                required
                type="number"
                min="1"
                placeholder="Discount value"
                value={couponForm.discountValue}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, discountValue: e.target.value })
                }
                className="field-input"
              />
              <input
                type="number"
                min="0"
                placeholder="Min order ₹"
                value={couponForm.minOrderAmount}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, minOrderAmount: e.target.value })
                }
                className="field-input"
              />
              <input
                required
                type="date"
                value={couponForm.expiresAt}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, expiresAt: e.target.value })
                }
                className="field-input"
              />
              <label className="flex items-center gap-2 text-xs text-ink px-2">
                <input
                  type="checkbox"
                  checked={couponForm.isPublic}
                  onChange={(e) =>
                    setCouponForm({ ...couponForm, isPublic: e.target.checked })
                  }
                />
                Public offer
              </label>
              <input
                placeholder="Short offer description"
                value={couponForm.description}
                onChange={(e) =>
                  setCouponForm({ ...couponForm, description: e.target.value })
                }
                className="field-input sm:col-span-2"
              />
              <button type="submit" className="btn-olive">
                Create Coupon
              </button>
            </form>

            <div className="space-y-4">
              {coupons.map((c) => (
                <div key={c._id} className="bg-surface border border-line p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-serif text-2xl tracking-[0.12em] text-ink">
                        {c.code}{" "}
                        <span className="font-sans text-[10px] uppercase tracking-[0.14em] text-olive ml-2">
                          {c.isPublic ? "Public" : "Private"}
                        </span>
                      </p>
                      <p className="text-xs text-muted">
                        {c.discountType === "percentage"
                          ? `${c.discountValue}% off`
                          : `₹${c.discountValue} off`}{" "}
                        &bull; Used {c.usedCount} time(s) &bull; Expires{" "}
                        {formatDate(c.expiresAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCoupon(c._id)}
                      className="text-muted hover:text-danger p-1"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-3 border-t border-line">
                    <input
                      type="text"
                      placeholder="user1@example.com, user2@example.com"
                      value={sendEmailMap[c._id] || ""}
                      onChange={(e) =>
                        setSendEmailMap((prev) => ({ ...prev, [c._id]: e.target.value }))
                      }
                      className="field-input"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendCoupon(c._id)}
                      className="btn-outline shrink-0"
                    >
                      <Mail size={13} />
                      Email &amp; Assign
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Users Tab */}
        {tab === "users" && (
          <div className="bg-surface border border-line overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-linen border-b border-line text-[10px] uppercase tracking-[0.16em] text-muted">
                <tr>
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="p-4 font-medium text-ink">{u.name}</td>
                    <td className="p-4 text-muted">{u.email}</td>
                    <td className="p-4 uppercase text-[10px] tracking-[0.14em] text-olive">
                      {u.role}
                    </td>
                    <td className="p-4 text-muted">{formatDate(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
