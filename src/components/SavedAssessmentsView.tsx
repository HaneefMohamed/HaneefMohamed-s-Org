import { BookmarkCheck, Bot, FileText, MapPin, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  DisasterIncident,
  Language,
  RescueMission,
  RescueResource,
  SavedAssessment,
  VisionAnalysisRecord,
} from "../types/resq";
import { formatIstDateTime } from "../utils/localization";
import { exportIncidentPdfReport } from "../utils/pdfExport";
import { SeverityIndicator } from "./SeverityIndicator";

interface SavedAssessmentsViewProps {
  lang: Language;
  savedAssessments: SavedAssessment[];
  incidents: DisasterIncident[];
  missions: RescueMission[];
  resources: RescueResource[];
  visionAnalyses: VisionAnalysisRecord[];
  onDeleteSaved: (id: string) => void;
  onSendToAgents: (incidentId: string) => void;
  onLocateOnMap: (incidentId: string) => void;
}

export function SavedAssessmentsView({
  lang,
  savedAssessments,
  incidents,
  missions,
  resources,
  visionAnalyses,
  onDeleteSaved,
  onSendToAgents,
  onLocateOnMap,
}: SavedAssessmentsViewProps) {
  const [selectedId, setSelectedId] = useState<string>(savedAssessments[0]?.id ?? "");

  const active =
    savedAssessments.find((s) => s.id === selectedId) ?? savedAssessments[0] ?? null;

  const handleExportPdf = (item: SavedAssessment) => {
    const inc = incidents.find((i) => i.id === item.incidentId);
    if (!inc) return;
    exportIncidentPdfReport({
      incident: inc,
      mission: missions.find((m) => m.incidentId === inc.id),
      vision: visionAnalyses.find((v) => v.id === item.visionRecordId || v.linkedIncidentId === inc.id),
      agentRun: item.agentRun,
      resources,
    });
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Saved Assessments Archive</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Revisit saved disaster assessments, AI explanations, and export PDF dossiers anytime.
          </p>
        </div>
        <span className="font-mono text-xs text-cyan-300 tabular-nums">
          {savedAssessments.length} Saved Records
        </span>
      </div>

      {savedAssessments.length === 0 ? (
        <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-10 text-center text-xs text-slate-300 space-y-2">
          <BookmarkCheck className="h-8 w-8 mx-auto text-slate-400" aria-hidden="true" />
          <p>No saved assessments yet. Complete a Guided Assessment or click Save Assessment in Five-Agent AI.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-5 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-3 space-y-2 max-h-[580px] overflow-y-auto">
            {savedAssessments.map((item) => {
              const isSelected = active?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors space-y-1.5 ${
                    isSelected
                      ? "bg-cyan-500/10 border-cyan-400/45"
                      : "bg-[#07111F] border-sky-400/10 hover:border-sky-400/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <SeverityIndicator severity={item.severity} lang={lang} compact />
                    <span className="text-[11px] text-slate-400">
                      {item.isDemoData ? "DEMO DATA" : "USER SAVED"}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-white">{item.title}</p>
                  <p className="text-[11px] text-slate-400">
                    {item.taluk} · {formatIstDateTime(item.savedAtIso)}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="xl:col-span-7 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-4">
            {active && (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <SeverityIndicator severity={active.severity} lang={lang} />
                      <span className="text-slate-300">{active.disasterType}</span>
                      <span aria-hidden="true" className="text-slate-400">·</span>
                      <span className="font-mono text-slate-300 tabular-nums">
                        {formatIstDateTime(active.savedAtIso)}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-white">{active.title}</h2>
                    <p className="text-xs text-slate-300">
                      {active.locality}, {active.taluk} · {active.lat.toFixed(4)}°N, {active.lng.toFixed(4)}°E
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleExportPdf(active)}
                      className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      Export PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => onLocateOnMap(active.incidentId)}
                      className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10223B] border border-sky-400/20 text-xs text-slate-100"
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      Map
                    </button>
                    <button
                      type="button"
                      onClick={() => onSendToAgents(active.incidentId)}
                      className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10223B] border border-sky-400/20 text-xs text-cyan-200"
                    >
                      <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                      Re-run Agents
                    </button>
                    {!active.isDemoData && (
                      <button
                        type="button"
                        onClick={() => onDeleteSaved(active.id)}
                        aria-label={`Delete saved assessment ${active.title}`}
                        className="touch-target p-1.5 rounded-lg bg-red-500/10 border border-red-400/30 text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3.5 text-xs space-y-1.5">
                  <p className="font-semibold text-cyan-300">Assessment Summary</p>
                  <p className="text-slate-200 leading-relaxed">{active.summary}</p>
                </div>

                {active.agentRun && (
                  <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3.5 text-xs space-y-2">
                    <p className="font-semibold text-white">AI Explanation Snapshot</p>
                    {active.agentRun.explanationSummary.map((line, idx) => (
                      <p key={idx} className="text-slate-300 leading-relaxed">
                        • {line}
                      </p>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
