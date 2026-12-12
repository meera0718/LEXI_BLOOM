import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { ApiError } from "@frontend/api/client";
import { useAuth } from "@frontend/authentication/AuthContext";
import { AuthGardenLayout } from "@frontend/authentication/AuthGardenLayout";

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/reader", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to sign in right now. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthGardenLayout
      subtitle="Read differently. Understand deeply. Learn confidently."
      heading="Welcome back to your learning garden"
      description="Sign in to open your reading documents, personalized appearance preferences, and study companions."
      footer={
        <p className="text-sm text-center text-[#4B5B61]">
          New to LEXI BLOOM?{" "}
          <Link
            to="/register"
            className="font-semibold text-[#2A665D] hover:text-[#1D4E47] underline decoration-[#A8CBBE] underline-offset-4"
          >
            Create an account
          </Link>
        </p>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-semibold text-[#1E3A40] mb-1.5"
          >
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CCB9] bg-[#FFFDF8] text-[#1F2937] placeholder:text-[#6B7280] text-base focus:outline-none focus:border-[#5D968B] focus:ring-2 focus:ring-[#A8CBBE]/70"
            placeholder="student@example.com"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="login-password"
              className="block text-sm font-semibold text-[#1E3A40]"
            >
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#5B4B7A] hover:text-[#3E3159] hover:underline underline-offset-2"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-[#D8CCB9] bg-[#FFFDF8] text-[#1F2937] placeholder:text-[#6B7280] text-base focus:outline-none focus:border-[#5D968B] focus:ring-2 focus:ring-[#A8CBBE]/70"
              placeholder="Enter your password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#51646A] hover:text-[#18383E] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#C8B6E2]"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 px-4 rounded-xl bg-[#8CC7E6] hover:bg-[#77B9DC] active:bg-[#64ABD2] text-[#0E2A3A] border border-[#6BAFD1]/60 font-semibold text-base shadow-sm disabled:opacity-60 transition-colors focus:outline-none focus:ring-2 focus:ring-[#5D968B]"
        >
          {submitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </AuthGardenLayout>
  );
};
