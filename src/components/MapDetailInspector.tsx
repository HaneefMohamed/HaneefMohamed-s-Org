import { Sparkles } from "lucide-react";
import {
  DisasterIncident,
  Language,
  MapInfrastructureAsset,
  ModuleId,
} from "../types/resq";
import { formatIstDateTime, tDisaster } from "../utils/localization";
import { SeverityIndicator } from "./SeverityIndicator";

interface MapDetailInspectorProps {
  selectedIncident: DisasterIncident | null;
  selectedAsset: MapInfrastructureAsset | null;
  assetMeta: Record<
    MapInfrastructureAsset["kind"],
    { label: string; color: string; short: string }
  >;
  lang: Language;
  onSendToAgents: (incidentId: string) => void;
  onNavigateModule: (module: ModuleId) => void;
}

export function MapDetailInspector({
  selectedIncident,
  selectedAsset,
  assetMeta,
  lang,
  onSendToAgents,
  onNavigateModule,
}: MapDetailInspectorProps) {
  return (
    <aside
      aria-label="Selected Map Feature Inspector"
      className="xl:col-span-4 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-col justify-between space-y-4"
    >
      {selectedIncident ? (
        <>
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <SeverityIndicator severity={selectedIncident.severity} lang={lang} />
              <span className="font-mono text-xs text-slate-300 tabular-nums">
                {selectedIncident.id.toUpperCase()} ·{" "}
                {selectedIncident.isDemoData ? "DEMO DATA" : "USER ENTRY"}
              </span>
            </div>

            <div>
              <h2 className="font-display text-lg font-semibold text-white leading-snug">
                {selectedIncident.title}
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                {selectedIncident.locality} · {selectedIncident.taluk} Taluk ·{" "}
                {tDisaster(selectedIncident.disasterType, lang)}
              </p>
            </div>

            {selectedIncident.imageUrl && (
              <div className="rounded-lg overflow-hidden border border-sky-400/15 aspect-video bg-[#07111F]">
                <img
                  src={selectedIncident.imageUrl}
                  alt={`Field reconnaissance imagery for ${selectedIncident.title} in ${selectedIncident.locality}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <dl className="grid grid-cols-2 gap-2.5 text-xs pt-1">
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <dt className="text-slate-300">Coordinates (GPS-Free)</dt>
                <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                  {selectedIncident.lat.toFixed(4)}°N, {selectedIncident.lng.toFixed(4)}°E
                </dd>
              </div>
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <dt className="text-slate-300">Assessment Status</dt>
                <dd className="text-slate-100 font-medium mt-0.5">
                  {selectedIncident.verificationStatus}
                </dd>
              </div>
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <dt className="text-slate-300">Est. Affected</dt>
                <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                  ~{selectedIncident.affectedPeopleEstimate} people
                </dd>
              </div>
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <dt className="text-slate-300">Road Access</dt>
                <dd className="text-slate-100 font-medium mt-0.5">
                  {selectedIncident.roadAccessibility}
                </dd>
              </div>
            </dl>

            <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10 space-y-1 text-xs">
              <p className="text-slate-300 font-medium">Recommended Action</p>
              <p className="text-slate-100 leading-relaxed">
                {selectedIncident.recommendedAction}
              </p>
              <p className="text-slate-300 pt-1">
                Source: {selectedIncident.georefSource} · {selectedIncident.groundControlRef} ·{" "}
                {formatIstDateTime(selectedIncident.timestampIso)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-sky-400/15">
            <button
              type="button"
              onClick={() => onSendToAgents(selectedIncident.id)}
              className="touch-target inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Run 5-Agent AI
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule("missions")}
              className="touch-target inline-flex items-center justify-center px-3 py-2.5 rounded-lg bg-[#10223B] hover:bg-[#163052] border border-sky-400/25 text-slate-100 font-medium text-xs transition-colors"
            >
              Mission Planner
            </button>
          </div>
        </>
      ) : selectedAsset ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-cyan-300">
              {assetMeta[selectedAsset.kind].label}
            </span>
            <span className="text-xs text-amber-200 font-mono">DEMO PIN</span>
          </div>
          <h2 className="font-display text-lg font-semibold text-white">
            {selectedAsset.name}
          </h2>
          <p className="text-xs text-slate-200">{selectedAsset.capacityOrStatus}</p>
          <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10 text-xs space-y-1">
            <p className="text-slate-300">Taluk: {selectedAsset.taluk}</p>
            <p className="font-mono tabular-nums text-slate-100">
              {selectedAsset.lat.toFixed(4)}° N, {selectedAsset.lng.toFixed(4)}° E
            </p>
            <p className="text-slate-300 pt-1">
              Note: Illustrative demo pin only. Verify official district directory before operational dispatch.
            </p>
          </div>
        </div>
      ) : (
        <div className="text-xs text-slate-300 py-12 text-center">
          Click or activate any marker on the Cuddalore map to inspect incident intelligence or infrastructure details.
        </div>
      )}
    </aside>
  );
}
