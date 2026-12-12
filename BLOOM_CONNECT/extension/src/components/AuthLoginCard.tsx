import React, { useState } from "react";
import { connectApi, ConnectApiError } from "@connect/api/connectClient";
import type { ConnectAuthSessionState } from "@connect-shared/types";

interface AuthLoginCardProps {
  onSignedIn: (session: ConnectAuthSessionState) => void;
  onOpenOptions?: () => void;
  compact?: boolean;
}

export const AuthLoginCard: React.FC<AuthLoginCardProps> = ({
  onSignedIn,
  onOpenOptions,
  compact = false,
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both your LEXI BLOOM email and password.");
      return;
    }
    setSubmitting(true);
    try {
      const session = await connectApi.loginExtension(email.trim(), password);
      setPassword("");
      onSignedIn(session);
    } catch (err) {
      setError(
        err instanceof ConnectApiError
          ? err.message
          : "Unable to sign in. Check your credentials and backend server."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={`rounded-xl border border-bloom-border bg-bloom-paper ${
        compact ? "p-3 space-y-2.5" : "p-4 space-y-3"
      }`}
      aria-label="Sign in to LEXI BLOOM"
    >
      <div>
        <h2 className="text-sm font-bold text-bloom-ink">
          Sign in to LEXI BLOOM
        </h2>
        <p className="text-xs text-bloom-muted">
          Your password is verified over the backend API and never stored by the extension.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-900"
        >
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="connect-email"
          className="block text-xs font-semibold text-bloom-ink mb-1"
        >
          Email
        </label>
        <input
          id="connect-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="student@example.com"
          className="w-full rounded-lg border border-bloom-border bg-white px-3 py-1.5 text-sm text-bloom-ink"
        />
      </div>

      <div>
        <label
          htmlFor="connect-password"
          className="block text-xs font-semibold text-bloom-ink mb-1"
        >
          Password
        </label>
        <input
          id="connect-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
          className="w-full rounded-lg border border-bloom-border bg-white px-3 py-1.5 text-sm text-bloom-ink"
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-bloom-teal px-3.5 py-2 text-xs font-semibold text-white hover:bg-bloom-teal-dark disabled:opacity-60"
        >
          {submitting ? "Signing in..." : "Sign in"}
        </button>
        {onOpenOptions && (
          <button
            type="button"
            onClick={onOpenOptions}
            className="text-xs font-semibold text-bloom-teal underline"
          >
            Backend Settings
          </button>
        )}
      </div>
    </form>
  );
};
