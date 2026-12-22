import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import toast from "react-hot-toast";
import { apiFetch } from "../lib/api";
import { StoreContext } from "./useStore";

const EMPTY_CART = { items: [], totalItems: 0, subtotal: 0, hasStockIssues: false };

// Shared store provider syncing auth session, cart, wishlist, categories, and public coupons
export function StoreProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState(EMPTY_CART);
  const [wishlist, setWishlist] = useState([]);
  const [categories, setCategories] = useState([]);
  const [publicCoupons, setPublicCoupons] = useState([]);

  // Load cart and wishlist for the currently authenticated user
  const refreshUserCollections = useCallback(async () => {
    try {
      const [cartRes, wishRes] = await Promise.all([
        apiFetch("/cart"),
        apiFetch("/wishlist"),
      ]);
      setCart(cartRes.cart || EMPTY_CART);
      setWishlist(wishRes.wishlist || []);
    } catch {
      // Keep current state if transient network error occurs
    }
  }, []);

  // Load public catalog metadata (categories & offers)
  const refreshCatalogMeta = useCallback(async () => {
    const [catRes, couponRes] = await Promise.allSettled([
      apiFetch("/categories"),
      apiFetch("/coupons"),
    ]);
    if (catRes.status === "fulfilled") {
      setCategories(catRes.value.categories || []);
    }
    if (couponRes.status === "fulfilled") {
      setPublicCoupons(couponRes.value.coupons || []);
    }
  }, []);

  // Check active cookie session on initial load
  const loadSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const data = await apiFetch("/getUserDetails");
      setUser(data.user || null);
      if (data.user) {
        await refreshUserCollections();
      } else {
        setCart(EMPTY_CART);
        setWishlist([]);
      }
    } catch {
      setUser(null);
      setCart(EMPTY_CART);
      setWishlist([]);
    } finally {
      setAuthLoading(false);
    }
  }, [refreshUserCollections]);

  useEffect(() => {
    let active = true;
    // Hydrate session and public catalog metadata asynchronously on mount
    Promise.allSettled([
      apiFetch("/getUserDetails"),
      apiFetch("/categories"),
      apiFetch("/coupons"),
    ]).then(([sessionRes, catRes, couponRes]) => {
      if (!active) return;
      if (catRes.status === "fulfilled") {
        setCategories(catRes.value.categories || []);
      }
      if (couponRes.status === "fulfilled") {
        setPublicCoupons(couponRes.value.coupons || []);
      }
      if (sessionRes.status === "fulfilled" && sessionRes.value.user) {
        setUser(sessionRes.value.user);
        refreshUserCollections().finally(() => {
          if (active) setAuthLoading(false);
        });
      } else {
        setUser(null);
        setCart(EMPTY_CART);
        setWishlist([]);
        setAuthLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [refreshUserCollections]);

  // Sign in and hydrate user cart/wishlist
  const login = useCallback(
    async (email, password) => {
      const data = await apiFetch("/login", {
        method: "POST",
        body: { email, password },
      });
      setUser(data.user);
      await refreshUserCollections();
      return data.user;
    },
    [refreshUserCollections],
  );

  // Register a new account and hydrate user state
  const register = useCallback(
    async (name, email, password) => {
      const data = await apiFetch("/register", {
        method: "POST",
        body: { name, email, password },
      });
      setUser(data.user);
      await refreshUserCollections();
      return data.user;
    },
    [refreshUserCollections],
  );

  // Log out via POST /logout and reset user-scoped state
  const logout = useCallback(async () => {
    try {
      await apiFetch("/logout", { method: "POST" });
    } finally {
      setUser(null);
      setCart(EMPTY_CART);
      setWishlist([]);
    }
  }, []);

  // Add item to server cart (prompts sign-in if unauthenticated)
  const addToCart = useCallback(
    async (productId, quantity = 1) => {
      if (!user) {
        toast.error("Please sign in to add items to your cart");
        return false;
      }
      try {
        const data = await apiFetch("/cart/items", {
          method: "POST",
          body: { productId, quantity },
        });
        setCart(data.cart || EMPTY_CART);
        toast.success("Added to cart");
        return true;
      } catch (err) {
        toast.error(err.message);
        return false;
      }
    },
    [user],
  );

  // Update quantity of an existing cart item
  const updateCartQuantity = useCallback(async (productId, quantity) => {
    try {
      const data = await apiFetch(`/cart/items/${productId}`, {
        method: "PUT",
        body: { quantity },
      });
      setCart(data.cart || EMPTY_CART);
    } catch (err) {
      toast.error(err.message);
    }
  }, []);

  // Remove a single item from cart
  const removeFromCart = useCallback(async (productId) => {
    try {
      const data = await apiFetch(`/cart/items/${productId}`, {
        method: "DELETE",
      });
      setCart(data.cart || EMPTY_CART);
      toast.success("Removed from cart");
    } catch (err) {
      toast.error(err.message);
    }
  }, []);

  // Clear all items from cart
  const clearCart = useCallback(async () => {
    try {
      const data = await apiFetch("/cart", { method: "DELETE" });
      setCart(data.cart || EMPTY_CART);
    } catch (err) {
      toast.error(err.message);
    }
  }, []);

  // Toggle a product inside the logged-in user's wishlist
  const toggleWishlist = useCallback(
    async (productId) => {
      if (!user) {
        toast.error("Please sign in to save items to your wishlist");
        return false;
      }
      const exists = wishlist.some((item) => item._id === productId);
      try {
        const data = await apiFetch(`/wishlist/${productId}`, {
          method: exists ? "DELETE" : "POST",
        });
        setWishlist(data.wishlist || []);
        toast.success(exists ? "Removed from wishlist" : "Saved to wishlist");
        return true;
      } catch (err) {
        toast.error(err.message);
        return false;
      }
    },
    [user, wishlist],
  );

  const wishlistIds = useMemo(
    () => new Set(wishlist.map((item) => item._id)),
    [wishlist],
  );

  const value = useMemo(
    () => ({
      user,
      setUser,
      authLoading,
      cart,
      setCart,
      wishlist,
      wishlistIds,
      categories,
      publicCoupons,
      refreshUserCollections,
      refreshCatalogMeta,
      loadSession,
      login,
      register,
      logout,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
    }),
    [
      user,
      authLoading,
      cart,
      wishlist,
      wishlistIds,
      categories,
      publicCoupons,
      refreshUserCollections,
      refreshCatalogMeta,
      loadSession,
      login,
      register,
      logout,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      toggleWishlist,
    ],
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}
