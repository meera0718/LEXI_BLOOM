import React from "react";
import { AlertCircle, Info, Loader2 } from "lucide-react";

interface WorkspaceHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  title,
  description,
  actions,
}) => {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 pb-2 border-b border-bloom-border/70">
      <div className="space-y-1 max-w-2xl">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-bloom-ink">
          {title}
        </h1>
        <p className="text-sm text-bloom-muted leading-relaxed">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
};

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  headingId?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  actions,
  headingId,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2
          id={headingId}
          className="text-base font-bold text-bloom-ink tracking-tight"
        >
          {title}
        </h2>
        {subtitle && <p className="text-xs text-bloom-muted mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
};

interface StateNoticeProps {
  variant: "error" | "info" | "loading" | "empty";
  message: string;
  action?: React.ReactNode;
}

export const StateNotice: React.FC<StateNoticeProps> = ({
  variant,
  message,
  action,
}) => {
  if (variant === "error") {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-900"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{message}</span>
        </div>
        {action}
      </div>
    );
  }

  if (variant === "loading") {
    return (
      <div
        role="status"
        className="flex items-center gap-2.5 rounded-xl border border-bloom-border bg-bloom-paper px-4 py-3 text-sm text-bloom-muted"
      >
        <Loader2 className="w-4 h-4 animate-spin text-bloom-teal shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
    );
  }

  if (variant === "empty") {
    return (
      <div className="rounded-xl border border-dashed border-bloom-border bg-bloom-paper/70 px-5 py-6 text-center space-y-3">
        <p className="text-sm text-bloom-muted">{message}</p>
        {action && <div className="flex justify-center">{action}</div>}
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-bloom-sage/70 bg-bloom-sky/45 px-4 py-3 text-sm text-bloom-ink"
    >
      <div className="flex items-center gap-2">
        <Info className="w-4 h-4 shrink-0 text-bloom-teal" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {action}
    </div>
  );
};
