import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, LayoutGrid, Lock, RotateCcw, Save } from "lucide-react";
import { StateNotice, WorkspaceHeader } from "@frontend/components/ui/WorkspacePrimitives";
import { useAppearance } from "@frontend/contexts/AppearanceContext";
import {
  DASHBOARD_DEFINITIONS,
  getDashboardDefinition,
  resolveDashboardLayout,
  type DashboardId,
} from "@frontend/themes/dashboardLayouts";
import type { DashboardLayoutConfig, DashboardLayoutsMap } from "@frontend/themes/presets";

const LAYOUT_MODE_OPTIONS: Array<{
  id: DashboardLayoutConfig["layout_mode"];
  label: string;
  desc: string;
}> = [
  { id: "spacious", label: "Spacious", desc: "Extra breathing room & single-focus primary panel" },
  { id: "balanced", label: "Balanced (Default)", desc: "Comfortable two-column harmony" },
  { id: "compact", label: "Compact", desc: "Tighter vertical density for smaller viewports" },
];

export const DashboardCustomisationPage: React.FC = () => {
  const {
    appearance,
    dashboardLayouts,
    saveDashboardLayouts,
    resetDashboardLayouts,
    isSaving,
  } = useAppearance();
  const colors = appearance.global_colors;

  const [selectedDashboard, setSelectedDashboard] = useState<DashboardId>("home");
  const [draftLayouts, setDraftLayouts] = useState<DashboardLayoutsMap>(dashboardLayouts);
  const [draggedSectionId, setDraggedSectionId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraftLayouts(dashboardLayouts);
  }, [dashboardLayouts]);

  const activeDef = useMemo(
    () => getDashboardDefinition(selectedDashboard),
    [selectedDashboard]
  );

  const resolved = useMemo(
    () => resolveDashboardLayout(draftLayouts, selectedDashboard),
    [draftLayouts, selectedDashboard]
  );

  const updateSelectedConfig = (updater: (prev: DashboardLayoutConfig) => DashboardLayoutConfig) => {
    const current: DashboardLayoutConfig = {
      layout_mode: resolved.layoutMode,
      section_order: resolved.orderedSectionIds,
      hidden_sections: resolved.hiddenSectionIds,
    };
    setDraftLayouts((prev) => ({
      ...prev,
      [selectedDashboard]: updater(current),
    }));
    setStatusMessage(null);
  };

  const handleToggleVisibility = (sectionId: string, essential?: boolean) => {
    if (essential) return;
    updateSelectedConfig((curr) => {
      const hidden = new Set(curr.hidden_sections);
      if (hidden.has(sectionId)) {
        hidden.delete(sectionId);
      } else {
        hidden.add(sectionId);
      }
      return { ...curr, hidden_sections: Array.from(hidden) };
    });
  };

  const handleMoveSection = (sectionId: string, direction: -1 | 1) => {
    updateSelectedConfig((curr) => {
      const order = [...curr.section_order];
      const index = order.indexOf(sectionId);
      if (index === -1) return curr;
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= order.length) return curr;
      [order[index], order[targetIndex]] = [order[targetIndex], order[index]];
      return { ...curr, section_order: order };
    });
  };

  const handleDropSection = (targetId: string) => {
    if (!draggedSectionId || draggedSectionId === targetId) return;
    updateSelectedConfig((curr) => {
      const order = [...curr.section_order];
      const from = order.indexOf(draggedSectionId);
      const to = order.indexOf(targetId);
      if (from === -1 || to === -1) return curr;
      const [moved] = order.splice(from, 1);
      order.splice(to, 0, moved);
      return { ...curr, section_order: order };
    });
    setDraggedSectionId(null);
  };

  const handleSave = async () => {
    setErrorMessage(null);
    try {
      await saveDashboardLayouts(draftLayouts);
      setStatusMessage(`Saved layout customisations for ${activeDef.label}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not save dashboard customisations."
      );
    }
  };

  const handleRestoreDashboardDefault = async () => {
    setErrorMessage(null);
    try {
      await resetDashboardLayouts(selectedDashboard);
      setStatusMessage(`Restored default layout for ${activeDef.label}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not reset dashboard layout."
      );
    }
  };

  const sectionLookup = useMemo(
    () => new Map(activeDef.sections.map((s) => [s.id, s])),
    [activeDef]
  );

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        title="Dashboard Customisation"
        description="Choose which dashboard sections appear, rearrange section order, and adjust spacing independently for each workspace."
        actions={
          <>
            <button
              type="button"
              onClick={() => void handleRestoreDashboardDefault()}
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold hover:opacity-85 disabled:opacity-50"
              style={{ borderColor: colors.border_color, backgroundColor: colors.card_background }}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Restore {activeDef.label} Default</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              style={{ backgroundColor: colors.heading_color }}
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{isSaving ? "Saving..." : "Save Layout Changes"}</span>
            </button>
          </>
        }
      />

      {statusMessage && <StateNotice variant="info" message={statusMessage} />}
      {errorMessage && <StateNotice variant="error" message={errorMessage} />}

      {/* Target Dashboard Selector */}
      <section
        aria-label="Select dashboard to customise"
        className="rounded-2xl border p-4 space-y-3"
        style={{ backgroundColor: colors.card_background, borderColor: colors.border_color }}
      >
        <div className="flex items-center gap-2">
          <LayoutGrid className="w-4 h-4" style={{ color: colors.heading_color }} aria-hidden="true" />
          <h2 className="text-sm font-bold" style={{ color: colors.heading_color }}>
            Select Dashboard to Customise
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {DASHBOARD_DEFINITIONS.map((dash) => {
            const active = dash.id === selectedDashboard;
            return (
              <button
                key={dash.id}
                type="button"
                onClick={() => {
                  setSelectedDashboard(dash.id);
                  setStatusMessage(null);
                }}
                className="rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: colors.heading_color,
                        color: "#FFFFFF",
                        borderColor: colors.heading_color,
                      }
                    : {
                        backgroundColor: colors.app_background,
                        color: colors.text_color,
                        borderColor: colors.border_color,
                      }
                }
              >
                {dash.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs opacity-75">{activeDef.description}</p>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Layout Arrangement & Section Controls */}
        <div className="xl:col-span-7 space-y-5">
          {/* Layout Density */}
          <section
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: colors.card_background, borderColor: colors.border_color }}
          >
            <h2 className="text-base font-bold" style={{ color: colors.heading_color }}>
              Layout Arrangement
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {LAYOUT_MODE_OPTIONS.map((opt) => {
                const selected = resolved.layoutMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      updateSelectedConfig((curr) => ({ ...curr, layout_mode: opt.id }))
                    }
                    className="rounded-xl border p-3 text-left transition-colors"
                    style={{
                      backgroundColor: selected ? colors.highlight_color : colors.app_background,
                      borderColor: selected ? colors.heading_color : colors.border_color,
                    }}
                  >
                    <p className="text-xs font-bold">{opt.label}</p>
                    <p className="text-[11px] opacity-80 mt-1">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section Visibility & Accessible Reordering */}
          <section
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: colors.card_background, borderColor: colors.border_color }}
          >
            <div>
              <h2 className="text-base font-bold" style={{ color: colors.heading_color }}>
                Section Visibility & Order
              </h2>
              <p className="text-xs opacity-75 mt-0.5">
                Drag sections or use the Up/Down controls. Essential controls remain locked so critical features stay reachable.
              </p>
            </div>

            <ul className="space-y-2.5">
              {resolved.orderedSectionIds.map((secId, index) => {
                const def = sectionLookup.get(secId);
                if (!def) return null;
                const isHidden = resolved.hiddenSectionIds.includes(secId);
                return (
                  <li
                    key={secId}
                    draggable
                    onDragStart={() => setDraggedSectionId(secId)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropSection(secId)}
                    className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
                    style={{
                      borderColor: colors.border_color,
                      backgroundColor: isHidden ? colors.app_background : colors.reading_surface_background,
                      opacity: isHidden ? 0.68 : 1,
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{def.label}</span>
                        {def.essential && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                            style={{ backgroundColor: colors.highlight_color, color: colors.text_color }}
                          >
                            <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                            Essential
                          </span>
                        )}
                      </div>
                      <p className="text-xs opacity-75 mt-0.5">{def.description}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Move ${def.label} up`}
                        disabled={index === 0}
                        onClick={() => handleMoveSection(secId, -1)}
                        className="rounded-lg border p-1.5 disabled:opacity-40"
                        style={{ borderColor: colors.border_color }}
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${def.label} down`}
                        disabled={index === resolved.orderedSectionIds.length - 1}
                        onClick={() => handleMoveSection(secId, 1)}
                        className="rounded-lg border p-1.5 disabled:opacity-40"
                        style={{ borderColor: colors.border_color }}
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={def.essential}
                        aria-label={
                          def.essential
                            ? `${def.label} is essential`
                            : isHidden
                            ? `Show ${def.label}`
                            : `Hide ${def.label}`
                        }
                        onClick={() => handleToggleVisibility(secId, def.essential)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-45"
                        style={{ borderColor: colors.border_color }}
                      >
                        {isHidden ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hidden</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Visible</span>
                          </>
                        )}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Right: Live Wireframe Layout Preview */}
        <aside className="xl:col-span-5">
          <section
            aria-label="Dashboard layout preview"
            className="rounded-2xl border p-5 space-y-4 sticky top-24"
            style={{ backgroundColor: colors.card_background, borderColor: colors.border_color }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold" style={{ color: colors.heading_color }}>
                Layout Preview: {activeDef.label}
              </h2>
              <span
                className="rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase"
                style={{ backgroundColor: colors.highlight_color, color: colors.text_color }}
              >
                {resolved.layoutMode}
              </span>
            </div>

            <div
              className={`rounded-xl border p-4 ${
                resolved.layoutMode === "spacious"
                  ? "space-y-4"
                  : resolved.layoutMode === "compact"
                  ? "space-y-2"
                  : "space-y-3"
              }`}
              style={{
                backgroundColor: colors.app_background,
                borderColor: colors.border_color,
              }}
            >
              {resolved.orderedSectionIds
                .filter((id) => !resolved.hiddenSectionIds.includes(id))
                .map((id, idx) => {
                  const def = sectionLookup.get(id);
                  if (!def) return null;
                  return (
                    <div
                      key={id}
                      className="rounded-lg border px-3 py-2.5 flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: colors.card_background,
                        borderColor: colors.border_color,
                      }}
                    >
                      <div>
                        <p className="text-xs font-bold">
                          {idx + 1}. {def.label}
                        </p>
                        <p className="text-[11px] opacity-75">{def.description}</p>
                      </div>
                      <span className="text-[10px] font-semibold uppercase opacity-65">
                        {def.essential ? "Core" : "Shown"}
                      </span>
                    </div>
                  );
                })}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
