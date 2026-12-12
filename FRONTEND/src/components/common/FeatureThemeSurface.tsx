import React, { useEffect, useState } from "react";
import { useAppearance } from "@frontend/contexts/AppearanceContext";
import type { FeatureKey } from "@frontend/themes/presets";

interface FeatureThemeSurfaceProps {
  feature: FeatureKey;
  children: React.ReactNode;
}

export const FeatureThemeSurface: React.FC<FeatureThemeSurfaceProps> = ({
  feature,
  children,
}) => {
  const { appearance, resolveFeatureColors } = useAppearance();
  const colors = resolveFeatureColors(feature);
  const [rulerY, setRulerY] = useState<number>(220);

  useEffect(() => {
    if (!appearance.typography.reading_ruler) return;
    const onMove = (e: MouseEvent) => setRulerY(e.clientY);
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [appearance.typography.reading_ruler]);

  return (
    <div
      data-feature-theme={feature}
      className="bloom-feature-surface rounded-2xl border p-4 sm:p-6 transition-colors"
      style={
        {
          "--feature-surface-bg": colors.reading_surface_background,
          "--feature-text": colors.text_color,
          "--feature-border": colors.border_color,
          backgroundColor: colors.reading_surface_background,
          color: colors.text_color,
          borderColor: colors.border_color,
        } as React.CSSProperties
      }
    >
      {appearance.typography.reading_ruler && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 right-0 z-40 h-10 border-y-2 border-teal-600/40 bg-yellow-200/20"
          style={{ top: `${Math.max(40, rulerY - 20)}px` }}
        />
      )}

      {children}
    </div>
  );
};
