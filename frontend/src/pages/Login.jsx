import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";
import PasswordInput from "../Components/PasswordInput";
import { useStore } from "../context/useStore";

// Minimal editorial sign-in page
export default function Login() {
  const navigate = useNavigate();
  const { login } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Submit credentials to POST /api/v1/login
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email.trim(), password);
      toast.success("Welcome back");
      navigate("/account");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-md mx-auto px-4 py-20">
        <div className="bg-surface border border-line p-8 sm:p-10">
          <p className="eyebrow text-center">Welcome Back</p>
          <h1 className="font-serif text-4xl text-ink text-center mt-2">
            Sign In
          </h1>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div>
              <label className="eyebrow block mb-1.5" htmlFor="login-email">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="field-input"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="eyebrow" htmlFor="login-password">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-[10px] uppercase tracking-[0.14em] text-olive hover:underline"
                >
                  Forgot?
                </Link>
              </div>
              <PasswordInput
                id="login-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-olive w-full mt-2">
              {loading ? "Signing In..." : "Sign In"}
            </button>
          </form>

          <p className="text-xs text-muted text-center mt-6">
            New to Claydraft?{" "}
            <Link to="/register" className="text-olive font-medium hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </Layout>
  );
}
