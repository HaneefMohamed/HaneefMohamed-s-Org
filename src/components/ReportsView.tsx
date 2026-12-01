import { Download, FileJson, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { HISTORICAL_DEMO_SERIES } from "../data/cuddaloreConstants";
import {
  AgentWorkflowRun,
  DisasterIncident,
  Language,
  ModuleId,
  RescueMission,
  RescueResource,
  VisionAnalysisRecord,
} from "../types/resq";
import { formatAreaSqKm, formatInr, formatIstDateTime } from "../utils/localization";
import { exportIncidentPdfReport } from "../utils/pdfExport";
import { buildIncidentsCsv, buildIncidentsGeoJson } from "../utils/resqEngine";
import { DeliverablesChecklistPanel } from "./DeliverablesChecklistPanel";
import { SeverityIndicator } from "./SeverityIndicator";

interface ReportsViewProps {
  lang: Language;
  incidents: DisasterIncident[];
  missions: RescueMission[];
  resources: RescueResource[];
  visionAnalyses: VisionAnalysisRecord[];
  agentRuns: AgentWorkflowRun[];
  onNavigateModule?: (module: ModuleId) => void;
}

export function ReportsView({
  lang,
  incidents,
  missions,
  resources,
  visionAnalyses,
  agentRuns,
  onNavigateModule,
}: ReportsViewProps) {
  const [selectedIncidentId, setSelectedIncidentId] = useState(incidents[0]?.id ?? "");
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const selectedIncident =
    incidents.find((i) => i.id === selectedIncidentId) ?? incidents[0];

  const linkedMission = missions.find((m) => m.incidentId === selectedIncident?.id);
  const linkedVision = visionAnalyses.find(
    (v) => v.id === selectedIncident?.visionAnalysisId || v.linkedIncidentId === selectedIncident?.id
  );
  const linkedAgentRun = agentRuns.find((r) => r.incidentId === selectedIncident?.id);

  const triggerDownload = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExportStatus(`Exported ${filename} (${formatIstDateTime(new Date())})`);
  };

  const handleExportPdf = () => {
    if (!selectedIncident) return;
    exportIncidentPdfReport({
      incident: selectedIncident,
      mission: linkedMission,
      vision: linkedVision,
      agentRun: linkedAgentRun,
      resources,
    });
    setExportStatus(`Exported PDF report for ${selectedIncident.id} (${formatIstDateTime(new Date())})`);
  };

  const handleExportCsv = () => {
    const csv = buildIncidentsCsv(incidents);
    triggerDownload("RESQ-AI_Cuddalore_Incidents_DEMO.csv", csv, "text/csv;charset=utf-8;");
  };

  const handleExportGeoJson = () => {
    const geojson = buildIncidentsGeoJson(incidents);
    triggerDownload(
      "RESQ-AI_Cuddalore_Incidents_DEMO.geojson",
      geojson,
      "application/geo+json;charset=utf-8;"
    );
  };

  return (
    <div className="space-y-4">
      <section className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Reports & Operational Analytics</h1>
          <p className="text-xs text-slate-300 mt-0.5">
            DEMO DATA · Incident dossiers, historical seasonal comparison, Deliverables Checklist, and PDF / CSV / GeoJSON exports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#10223B] hover:bg-[#163052] border border-sky-400/25 text-slate-100 font-medium text-xs transition-colors"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleExportGeoJson}
            className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#10223B] hover:bg-[#163052] border border-sky-400/25 text-slate-100 font-medium text-xs transition-colors"
          >
            <FileJson className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            Export GeoJSON
          </button>
        </div>
      </section>

      {exportStatus && (
        <div
          role="status"
          aria-live="polite"
          className="bg-emerald-500/10 border border-emerald-500/35 rounded-lg px-3.5 py-2 text-xs text-emerald-200 flex items-center gap-2"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{exportStatus}</span>
        </div>
      )}

      {/* Deliverables Checklist */}
      <DeliverablesChecklistPanel onNavigateModule={onNavigateModule} />

      {/* Historical Comparison Chart */}
      <section aria-labelledby="seasonal-chart-heading" className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4">
        <h2 id="seasonal-chart-heading" className="font-display text-base font-semibold text-white">
          Cuddalore Monsoon Seasonal Comparison (Illustrative Reference)
        </h2>
        <p id="seasonal-chart-desc" className="text-xs text-slate-300 mb-3">
          DEMO DATA · Line chart comparing seasonal incident count and estimated affected population across 2021 NE Monsoon (620 affected) through 2024 Fengal (890 affected) and the active drill (560 affected).
        </p>
        <div
          role="img"
          aria-label="Seasonal monsoon comparison line chart"
          aria-describedby="seasonal-chart-desc"
          className="h-60 w-full"
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={HISTORICAL_DEMO_SERIES} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
              <XAxis dataKey="season" tick={{ fill: "#CBD5E1", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#CBD5E1", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#07111F",
                  borderColor: "rgba(56,189,248,0.3)",
                  borderRadius: "8px",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Line
                type="monotone"
                dataKey="affected"
                name="Est. Affected Population (Demo)"
                stroke="#22D3EE"
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="incidents"
                name="Recorded Incidents (Demo)"
                stroke="#F97316"
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Structured Incident Dossier Preview */}
      {selectedIncident && (
        <section className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Comprehensive Incident Report Preview
              </h2>
              <p className="text-xs text-slate-300">
                Select any Cuddalore incident to inspect and export as PDF
              </p>
            </div>

            <select
              value={selectedIncident.id}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              aria-label="Select incident for report preview"
              className="touch-target px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100 max-w-sm"
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.id.toUpperCase()} — {inc.locality} ({inc.severity})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityIndicator severity={selectedIncident.severity} lang={lang} />
                <span className="text-slate-200 font-medium">{selectedIncident.disasterType}</span>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span className="text-slate-300">Verification: {selectedIncident.verificationStatus}</span>
              </div>

              <h3 className="font-display text-base font-semibold text-white">
                {selectedIncident.title}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 space-y-1">
                  <p className="text-slate-300 font-semibold">Georeferencing Provenance (GPS-Free)</p>
                  <p className="font-mono text-slate-100 tabular-nums">
                    {selectedIncident.lat.toFixed(5)}° N, {selectedIncident.lng.toFixed(5)}° E
                  </p>
                  <p className="text-slate-200">Source: {selectedIncident.georefSource}</p>
                  <p className="text-slate-300">
                    GCL Ref: {selectedIncident.groundControlRef} · Confidence: {selectedIncident.locationConfidence}
                  </p>
                </div>

                <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 space-y-1">
                  <p className="text-slate-300 font-semibold">Impact & Accessibility</p>
                  <p className="text-slate-100">
                    Affected: ~{selectedIncident.affectedPeopleEstimate} people ·{" "}
                    {formatAreaSqKm(selectedIncident.affectedAreaSqKm)}
                  </p>
                  <p className="text-slate-200">
                    Road Access: {selectedIncident.roadAccessibility} · Building: {selectedIncident.buildingDamageLevel}
                  </p>
                  <p className="text-slate-300">
                    Flood Depth: {selectedIncident.floodDepthMeters !== null ? `${selectedIncident.floodDepthMeters} m` : "Unknown"}
                  </p>
                </div>
              </div>

              <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 space-y-1">
                <p className="text-slate-300 font-semibold">AI Assessment & Agent Recommendations</p>
                {linkedVision ? (
                  <p className="text-slate-100">
                    Vision ({linkedVision.analysisMode}): {linkedVision.detections.length} detections ({linkedVision.confidence}% confidence).{" "}
                    {linkedVision.recommendedResponse}
                  </p>
                ) : (
                  <p className="text-slate-300">No linked image/video analysis attached yet.</p>
                )}
                {linkedAgentRun && (
                  <p className="text-cyan-200 pt-1">{linkedAgentRun.combinedRecommendation}</p>
                )}
              </div>

              <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 space-y-1">
                <p className="text-slate-300 font-semibold">Mission Status & Resource Allocation</p>
                {linkedMission ? (
                  <p className="text-slate-100">
                    {linkedMission.code} ({linkedMission.stage}) · Team: {linkedMission.assignedTeam} ·{" "}
                    Budget: {formatInr(linkedMission.estimatedCostInr)} ·{" "}
                    {linkedMission.humanApproved ? "Human Approved" : "Awaiting Approval"}
                  </p>
                ) : (
                  <p className="text-slate-300">No active mission created for this incident yet.</p>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 space-y-2">
              <p className="font-semibold text-slate-200">Visual Evidence</p>
              {selectedIncident.imageUrl ? (
                <div className="rounded-lg overflow-hidden border border-sky-400/15 aspect-video bg-[#07111F]">
                  <img
                    src={selectedIncident.imageUrl}
                    alt={`Visual evidence for ${selectedIncident.locality} (${selectedIncident.disasterType})`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="rounded-lg border border-sky-400/15 aspect-video bg-[#07111F] flex items-center justify-center text-slate-300">
                  No image attached
                </div>
              )}
              <p className="text-[11px] text-slate-300">
                Logged {formatIstDateTime(selectedIncident.timestampIso)} ·{" "}
                {selectedIncident.isDemoData ? "DEMO DATA" : "OPERATOR RECORD"}
              </p>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
