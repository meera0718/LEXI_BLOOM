import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { ApiError } from "@frontend/api/client";
import { useAuth } from "@frontend/authentication/AuthContext";
import { AuthGardenLayout } from "@frontend/authentication/AuthGardenLayout";

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register(email.trim(), password);
      navigate("/reader", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to create account right now. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthGardenLayout
      subtitle="Bloom brilliantly at your own pace."
      heading="Create your student account"
      description="Your documents, reading preferences, and learning notes stay private to your personal garden."
      footer={
        <p className="text-sm text-center text-[#4B5B61]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-[#2A665D] hover:text-[#1D4E47] underline decoration-[#A8CBBE] underline-offset-4"
          >
            Sign in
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
            htmlFor="register-email"
            className="block text-sm font-semibold text-[#1E3A40] mb-1.5"
          >
            Email address
          </label>
          <input
            id="register-email"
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
          <label
            htmlFor="register-password"
            className="block text-sm font-semibold text-[#1E3A40] mb-1.5"
          >
            Password (minimum 8 characters)
          </label>
          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-[#D8CCB9] bg-[#FFFDF8] text-[#1F2937] placeholder:text-[#6B7280] text-base focus:outline-none focus:border-[#5D968B] focus:ring-2 focus:ring-[#A8CBBE]/70"
              placeholder="At least 8 characters"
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

        <div>
          <label
            htmlFor="register-confirm"
            className="block text-sm font-semibold text-[#1E3A40] mb-1.5"
          >
            Confirm password
          </label>
          <input
            id="register-confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CCB9] bg-[#FFFDF8] text-[#1F2937] placeholder:text-[#6B7280] text-base focus:outline-none focus:border-[#5D968B] focus:ring-2 focus:ring-[#A8CBBE]/70"
            placeholder="Re-enter your password"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 px-4 rounded-xl bg-[#8CC7E6] hover:bg-[#77B9DC] active:bg-[#64ABD2] text-[#0E2A3A] border border-[#6BAFD1]/60 font-semibold text-base shadow-sm disabled:opacity-60 transition-colors focus:outline-none focus:ring-2 focus:ring-[#5D968B]"
        >
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>
    </AuthGardenLayout>
  );
};
