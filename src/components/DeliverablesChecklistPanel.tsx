import { ArrowUpRight, CheckCircle2, ClipboardCheck, Cpu } from "lucide-react";
import { DELIVERABLES_CHECKLIST } from "../data/cuddaloreConstants";
import { ModuleId } from "../types/resq";

interface DeliverablesChecklistPanelProps {
  onNavigateModule?: (module: ModuleId) => void;
}

export function DeliverablesChecklistPanel({
  onNavigateModule,
}: DeliverablesChecklistPanelProps) {
  const implementedCount = DELIVERABLES_CHECKLIST.filter(
    (d) => d.status === "Implemented"
  ).length;

  return (
    <section
      aria-labelledby="deliverables-checklist-heading"
      className="bg-[#0C1A2E] border border-sky-400/20 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            <span>System Verification & Requirement Traceability</span>
          </div>
          <h2
            id="deliverables-checklist-heading"
            className="font-display text-base sm:text-lg font-bold text-white"
          >
            Deliverables Checklist
          </h2>
          <p className="text-xs text-slate-300">
            Maps each disaster-intelligence requirement directly to the RESQ-AI module or simulated subsystem that fulfills it.
          </p>
        </div>

        <div className="px-3 py-1.5 rounded-lg bg-[#07111F] border border-emerald-400/30 text-xs font-mono text-emerald-300 tabular-nums">
          {implementedCount}/{DELIVERABLES_CHECKLIST.length} Core · 1 Simulated Edge
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {DELIVERABLES_CHECKLIST.map((item, idx) => {
          const isSim = item.status === "Simulated (Demo)";
          return (
            <article
              key={item.id}
              className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-cyan-300 tabular-nums">
                    REQ-{String(idx + 1).padStart(2, "0")} · {item.requirement}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border whitespace-nowrap ${
                      isSim
                        ? "bg-amber-500/15 border-amber-400/35 text-amber-200"
                        : "bg-emerald-500/15 border-emerald-400/35 text-emerald-200"
                    }`}
                  >
                    {isSim ? (
                      <Cpu className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    )}
                    {item.status}
                  </span>
                </div>
                <p className="text-xs font-semibold text-white">{item.featureMapping}</p>
                <p className="text-xs text-slate-300 leading-relaxed">{item.details}</p>
              </div>

              {onNavigateModule && (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigateModule(item.evidenceModule)}
                    aria-label={`Open ${item.featureMapping} module`}
                    className="touch-target inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0C1A2E] hover:bg-[#132947] border border-sky-400/25 text-xs font-medium text-cyan-200 transition-colors"
                  >
                    <span>Open Module</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
