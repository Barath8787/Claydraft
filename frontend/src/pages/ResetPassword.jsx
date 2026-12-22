import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "../Components/Layout";
import { useStore } from "../context/useStore";
import { apiFetch } from "../lib/api";

// Forgot-password request page
export function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Request a password reset email via POST /api/v1/password/forget
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await apiFetch("/password/forget", {
        method: "POST",
        body: { email: email.trim() },
      });
      setSentMessage(data.message);
      toast.success("Check your inbox");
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
          <p className="eyebrow text-center">Account Recovery</p>
          <h1 className="font-serif text-4xl text-ink text-center mt-2">
            Reset Password
          </h1>

          {sentMessage ? (
            <div className="mt-8 text-center space-y-4">
              <p className="text-sm text-muted leading-6">{sentMessage}</p>
              <Link to="/login" className="btn-outline">
                Back to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              <div>
                <label className="eyebrow block mb-1.5" htmlFor="fp-email">
                  Email Address
                </label>
                <input
                  id="fp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="field-input"
                />
              </div>
              <button type="submit" disabled={loading} className="btn-olive w-full">
                {loading ? "Sending..." : "Send Reset Link"}
              </button>
              <p className="text-xs text-muted text-center pt-2">
                <Link to="/login" className="hover:text-olive">
                  Back to Sign In
                </Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </Layout>
  );
}

// Password reset confirmation page linked from emailed reset URLs
export function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { loadSession } = useStore();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // Submit new password via POST /api/v1/password/reset/:token
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch(`/password/reset/${token}`, {
        method: "POST",
        body: { password, confirmPassword },
      });
      await loadSession();
      toast.success("Password updated");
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
          <p className="eyebrow text-center">New Password</p>
          <h1 className="font-serif text-4xl text-ink text-center mt-2">
            Choose Password
          </h1>
          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password"
              className="field-input"
            />
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="field-input"
            />
            <button type="submit" disabled={loading} className="btn-olive w-full">
              {loading ? "Saving..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
