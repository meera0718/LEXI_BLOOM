import React from "react";
import { Link } from "react-router-dom";
import { Chrome, LayoutGrid, Palette, ArrowRight, UserCircle } from "lucide-react";
import { WorkspaceHeader } from "@frontend/components/ui/WorkspacePrimitives";
import { useAppearance } from "@frontend/contexts/AppearanceContext";

export const SettingsPage: React.FC = () => {
  const { appearance } = useAppearance();
  const colors = appearance.global_colors;

  const cards = [
    {
      to: "/settings/appearance",
      title: "Appearance Studio",
      desc: "Manage global pastel & dyslexia palettes, typography sizing, line spacing, and reading comfort.",
      icon: <Palette className="w-5 h-5" aria-hidden="true" />,
      cta: "Open Appearance Studio",
    },
    {
      to: "/settings/dashboards",
      title: "Dashboard Customisation",
      desc: "Show, hide, reorder, and adjust layout density independently for Home and each feature workspace.",
      icon: <LayoutGrid className="w-5 h-5" aria-hidden="true" />,
      cta: "Customise Dashboards",
    },
    {
      to: "/profile",
      title: "Student Profile",
      desc: "View account identity, connected devices, and active sign-in details.",
      icon: <UserCircle className="w-5 h-5" aria-hidden="true" />,
      cta: "View Profile",
    },
    {
      to: "/connect",
      title: "BLOOM CONNECT Extension",
      desc: "Configure Chrome extension defaults, speech rate, and connected browser sessions.",
      icon: <Chrome className="w-5 h-5" aria-hidden="true" />,
      cta: "Manage Extension",
    },
  ];

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        title="Settings"
        description="Central hub for personalisation, reading comfort, dashboard layout control, and account management."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {cards.map((card) => (
          <Link
            key={card.to}
            to={card.to}
            className="rounded-2xl border p-5 flex flex-col justify-between gap-4 hover:shadow-sm transition-shadow"
            style={{
              backgroundColor: colors.card_background,
              borderColor: colors.border_color,
            }}
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2.5" style={{ color: colors.heading_color }}>
                {card.icon}
                <h2 className="text-base font-bold">{card.title}</h2>
              </div>
              <p className="text-sm opacity-80 leading-relaxed">{card.desc}</p>
            </div>
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: colors.link_color }}
            >
              <span>{card.cta}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
};
