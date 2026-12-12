import React, { useMemo, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BookMarked,
  BookOpen,
  CheckSquare,
  ChevronRight,
  Chrome,
  FileText,
  Headphones,
  Home,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Network,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sparkles,
  UserCircle,
  X,
} from "lucide-react";
import { useAuth } from "@frontend/authentication/AuthContext";
import { useAppearance } from "@frontend/contexts/AppearanceContext";

interface NavItem {
  to: string;
  label: string;
  group: string;
  icon: React.ReactNode;
}

interface NavGroup {
  heading: string | null;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: null,
    items: [
      {
        to: "/",
        label: "Home",
        group: "Workspace",
        icon: <Home className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
  },
  {
    heading: "LEARNING TOOLS",
    items: [
      {
        to: "/reader",
        label: "BLOOM READER",
        group: "Learning Tools",
        icon: <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        to: "/voice",
        label: "BLOOM VOICE",
        group: "Learning Tools",
        icon: <Headphones className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        to: "/simplify",
        label: "BLOOM SIMPLIFY",
        group: "Learning Tools",
        icon: <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        to: "/visual",
        label: "BLOOM VISUAL",
        group: "Learning Tools",
        icon: <Network className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
  },
  {
    heading: "STUDY TOOLS",
    items: [
      {
        to: "/quiz",
        label: "BLOOM QUIZ",
        group: "Study Tools",
        icon: <CheckSquare className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        to: "/words",
        label: "BLOOM WORDS",
        group: "Study Tools",
        icon: <BookMarked className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        to: "/notes",
        label: "BLOOM NOTES",
        group: "Study Tools",
        icon: <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
  },
  {
    heading: "INTELLIGENCE",
    items: [
      {
        to: "/lens",
        label: "BLOOM LENS",
        group: "Intelligence",
        icon: <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
  },
  {
    heading: "BROWSER INTEGRATION",
    items: [
      {
        to: "/connect",
        label: "BLOOM CONNECT",
        group: "Browser Integration",
        icon: <Chrome className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
  },
  {
    heading: "PERSONALISATION",
    items: [
      {
        to: "/settings/appearance",
        label: "Appearance Studio",
        group: "Personalisation",
        icon: <Palette className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        to: "/settings/dashboards",
        label: "Dashboard Customisation",
        group: "Personalisation",
        icon: <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        to: "/profile",
        label: "Profile",
        group: "Personalisation",
        icon: <UserCircle className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        to: "/settings",
        label: "Settings",
        group: "Personalisation",
        icon: <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
  },
];

const FLAT_NAV = NAV_GROUPS.flatMap((g) => g.items);

export const AppShell: React.FC = () => {
  const { user, logout } = useAuth();
  const { appearance } = useAppearance();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const colors = appearance.global_colors;

  const activeRoute = useMemo(() => {
    const exact = FLAT_NAV.find((item) => item.to === location.pathname);
    if (exact) return exact;
    return (
      FLAT_NAV.find(
        (item) => item.to !== "/" && location.pathname.startsWith(item.to)
      ) ?? FLAT_NAV[0]
    );
  }, [location.pathname]);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center ${
      sidebarCollapsed ? "lg:justify-center lg:px-2.5" : "gap-2.5 px-3"
    } py-2 rounded-xl text-sm font-medium transition-colors ${
      isActive ? "font-semibold shadow-sm" : "hover:opacity-85"
    }`;

  return (
    <div
      className="bloom-themed-shell min-h-screen flex flex-col"
      style={{ backgroundColor: colors.app_background, color: colors.text_color }}
    >
      <a href="#main-content" className="sr-skip-link">
        Skip to main workspace
      </a>

      {/* Clean Focused Top Header */}
      <header
        className="sticky top-0 z-30 border-b px-4 sm:px-6 py-3"
        style={{
          backgroundColor: colors.card_background,
          borderColor: colors.border_color,
        }}
      >
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden rounded-xl border p-2 shrink-0"
              style={{ borderColor: colors.border_color }}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden lg:inline-flex rounded-xl border p-2 shrink-0 hover:opacity-80"
              style={{ borderColor: colors.border_color }}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-1.5 text-xs opacity-75 truncate"
              >
                <NavLink to="/" className="hover:underline font-medium">
                  LEXI BLOOM
                </NavLink>
                <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{activeRoute.group}</span>
              </nav>
              <p
                className="text-sm sm:text-base font-bold truncate"
                style={{ color: colors.heading_color }}
              >
                {activeRoute.label}
              </p>
            </div>
          </div>

          {/* Minimal Contextual Right Profile Menu */}
          <div className="flex items-center gap-2.5 shrink-0">
            {user && (
              <NavLink
                to="/profile"
                className="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs sm:text-sm font-medium hover:opacity-90"
                style={{
                  borderColor: colors.border_color,
                  backgroundColor: colors.app_background,
                  color: colors.text_color,
                }}
                title={user.email}
              >
                <UserCircle className="w-4 h-4 shrink-0" style={{ color: colors.heading_color }} aria-hidden="true" />
                <span className="hidden sm:inline truncate max-w-[150px]">
                  {user.email}
                </span>
              </NavLink>
            )}

            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-medium hover:opacity-85"
              style={{
                backgroundColor: colors.card_background,
                borderColor: colors.border_color,
              }}
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout: Grouped Collapsible Sidebar + Content */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex flex-col lg:flex-row">
        <aside
          aria-label="Primary features"
          className={`bloom-themed-sidebar shrink-0 border-b lg:border-b-0 lg:border-r transition-all ${
            sidebarCollapsed ? "lg:w-[72px]" : "lg:w-[272px]"
          } ${mobileMenuOpen ? "block" : "hidden lg:block"}`}
          style={{
            backgroundColor: colors.sidebar_background,
            borderColor: colors.border_color,
          }}
        >
          <div className="p-3.5 border-b flex items-center gap-2.5" style={{ borderColor: colors.border_color }}>
            <div
              className="p-2 rounded-xl shrink-0"
              style={{ backgroundColor: colors.highlight_color, color: colors.heading_color }}
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <span
                  className="text-sm font-bold tracking-wide block truncate"
                  style={{ color: colors.heading_color }}
                >
                  LEXI BLOOM
                </span>
                <span className="text-[11px] opacity-75 block truncate">
                  Accessible Learning
                </span>
              </div>
            )}
          </div>

          <nav aria-label="Sidebar feature navigation" className="p-3 space-y-5">
            {NAV_GROUPS.map((group, idx) => (
              <div key={group.heading ?? `group-${idx}`} className="space-y-1">
                {group.heading && !sidebarCollapsed && (
                  <p className="px-3 text-[11px] font-bold uppercase tracking-wider opacity-65">
                    {group.heading}
                  </p>
                )}
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/" || item.to === "/settings"}
                    onClick={() => setMobileMenuOpen(false)}
                    title={sidebarCollapsed ? item.label : undefined}
                    aria-label={item.label}
                    className={navLinkClass}
                    style={({ isActive }) =>
                      isActive
                        ? {
                            backgroundColor: colors.heading_color,
                            color: "#FFFFFF",
                          }
                        : { color: colors.text_color }
                    }
                  >
                    {item.icon}
                    {(!sidebarCollapsed || mobileMenuOpen) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </aside>

        <main
          id="main-content"
          className="flex-1 min-w-0 px-4 py-6 sm:px-8 sm:py-7 overflow-x-hidden"
          style={{
            backgroundColor: colors.app_background,
            color: colors.text_color,
          }}
        >
          <div className="max-w-[1200px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
