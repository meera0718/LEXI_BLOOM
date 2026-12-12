import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LogOut, Palette, ShieldCheck, UserCircle } from "lucide-react";
import { apiFetch } from "@frontend/api/client";
import { useAuth } from "@frontend/authentication/AuthContext";
import { useAppearance } from "@frontend/contexts/AppearanceContext";

interface SessionInfo {
  id: string;
  device_label: string;
  extension_version: string;
  last_active_at: string;
}

export const ProfilePage: React.FC = () => {
  const { user, logout } = useAuth();
  const { appearance } = useAppearance();
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const colors = appearance.global_colors;

  useEffect(() => {
    apiFetch<{ items: SessionInfo[] }>("/connect/auth/session")
      .then((res) => setSessions(res.items || []))
      .catch(() => setSessions([]));
  }, []);

  return (
    <div className="max-w-3xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold" style={{ color: colors.heading_color }}>
          Student Profile
        </h1>
        <p className="text-sm opacity-80">
          Account credentials, personalized reading comfort summary, and active extension sessions.
        </p>
      </header>

      <section
        className="bloom-themed-card rounded-2xl border p-6 space-y-4"
        style={{ backgroundColor: colors.card_background, borderColor: colors.border_color }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <UserCircle className="w-12 h-12" style={{ color: colors.heading_color }} />
            <div>
              <p className="text-lg font-bold">{user?.email}</p>
              <p className="text-xs opacity-75">
                Account ID: {user?.id} · Active: {user?.is_active ? "Yes" : "No"}
              </p>
              {user?.created_at && (
                <p className="text-xs opacity-75">
                  Member since {new Date(user.created_at).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold"
            style={{ borderColor: colors.border_color }}
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>
      </section>

      <section
        className="bloom-themed-card rounded-2xl border p-6 space-y-3"
        style={{ backgroundColor: colors.card_background, borderColor: colors.border_color }}
      >
        <h2 className="text-base font-bold flex items-center gap-2" style={{ color: colors.heading_color }}>
          <Palette className="w-4 h-4" />
          Appearance & Reading Preferences
        </h2>
        <p className="text-sm">
          Active Global Preset: <strong>{appearance.active_preset.replace(/_/g, " ")}</strong> · Font:{" "}
          <strong>{appearance.typography.font_family}</strong> ({appearance.typography.font_size}px)
        </p>
        <Link
          to="/settings/appearance"
          className="inline-block rounded-xl px-4 py-2 text-sm font-semibold text-white"
          style={{ backgroundColor: colors.heading_color }}
        >
          Customize in Appearance Studio
        </Link>
      </section>

      <section
        className="bloom-themed-card rounded-2xl border p-6 space-y-3"
        style={{ backgroundColor: colors.card_background, borderColor: colors.border_color }}
      >
        <h2 className="text-base font-bold flex items-center gap-2" style={{ color: colors.heading_color }}>
          <ShieldCheck className="w-4 h-4" />
          Connected Chrome Extension Sessions ({sessions.length})
        </h2>
        {sessions.length === 0 ? (
          <p className="text-sm opacity-80">
            No active BLOOM CONNECT Chrome extension sessions linked. Visit{" "}
            <Link to="/connect" className="underline font-semibold" style={{ color: colors.link_color }}>
              BLOOM CONNECT
            </Link>{" "}
            to set up the Chrome extension.
          </p>
        ) : (
          <ul className="space-y-2 text-sm">
            {sessions.map((s) => (
              <li
                key={s.id}
                className="rounded-xl border px-3 py-2 flex items-center justify-between"
                style={{ borderColor: colors.border_color }}
              >
                <span>
                  {s.device_label} (v{s.extension_version})
                </span>
                <span className="text-xs opacity-75">
                  Active {new Date(s.last_active_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
