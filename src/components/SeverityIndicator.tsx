import { AlertOctagon, AlertTriangle, CheckCircle2, HelpCircle, Info } from "lucide-react";
import { Language, Severity } from "../types/resq";
import { tSeverity } from "../utils/localization";

interface SeverityIndicatorProps {
  severity: Severity;
  lang: Language;
  compact?: boolean;
}

export function SeverityIndicator({ severity, lang, compact = false }: SeverityIndicatorProps) {
  const styles: Record<Severity, { text: string; icon: typeof AlertOctagon; border: string; bg: string }> = {
    Critical: {
      text: "text-red-300",
      border: "border-red-500/45",
      bg: "bg-red-500/15",
      icon: AlertOctagon,
    },
    High: {
      text: "text-orange-300",
      border: "border-orange-500/45",
      bg: "bg-orange-500/15",
      icon: AlertTriangle,
    },
    Moderate: {
      text: "text-amber-200",
      border: "border-amber-500/45",
      bg: "bg-amber-500/15",
      icon: Info,
    },
    Low: {
      text: "text-emerald-300",
      border: "border-emerald-500/45",
      bg: "bg-emerald-500/15",
      icon: CheckCircle2,
    },
    Unknown: {
      text: "text-slate-300",
      border: "border-slate-500/45",
      bg: "bg-slate-500/15",
      icon: HelpCircle,
    },
  };

  const cfg = styles[severity];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${cfg.bg} ${cfg.border} ${cfg.text}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? severity : tSeverity(severity, lang)}</span>
    </span>
  );
}

export function severityHexColor(severity: Severity): string {
  switch (severity) {
    case "Critical":
      return "#EF4444";
    case "High":
      return "#F97316";
    case "Moderate":
      return "#F59E0B";
    case "Low":
      return "#10B981";
    default:
      return "#94A3B8";
  }
}
