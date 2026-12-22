import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";
import PasswordInput from "../Components/PasswordInput";
import { useStore } from "../context/useStore";

// Minimal editorial registration page
export default function Register() {
  const navigate = useNavigate();
  const { register } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Create account via POST /api/v1/register
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register(name.trim(), email.trim(), password);
      toast.success("Account created");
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
          <p className="eyebrow text-center">Join Claydraft</p>
          <h1 className="font-serif text-4xl text-ink text-center mt-2">
            Create Account
          </h1>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <div>
              <label className="eyebrow block mb-1.5" htmlFor="reg-name">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={4}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="field-input"
              />
            </div>

            <div>
              <label className="eyebrow block mb-1.5" htmlFor="reg-email">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="field-input"
              />
            </div>

            <div>
              <label className="eyebrow block mb-1.5" htmlFor="reg-password">
                Password
              </label>
              <PasswordInput
                id="reg-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-olive w-full mt-2">
              {loading ? "Creating..." : "Create Account"}
            </button>
          </form>

          <p className="text-xs text-muted text-center mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-olive font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </Layout>
  );
}
