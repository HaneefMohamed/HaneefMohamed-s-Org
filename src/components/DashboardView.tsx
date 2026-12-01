import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  Bot,
  Compass,
  Crosshair,
  Download,
  FileText,
  HelpCircle,
  MapPin,
  Navigation,
  Package,
  ScanEye,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CUDDALORE_HUBS } from "../data/cuddaloreSeed";
import {
  AgentWorkflowRun,
  AppNotification,
  DisasterIncident,
  Language,
  ModuleId,
  RescueMission,
  RescueResource,
  SavedAssessment,
  Severity,
  VisionAnalysisRecord,
} from "../types/resq";
import { formatIstTime, t, tDisaster } from "../utils/localization";
import { exportIncidentPdfReport } from "../utils/pdfExport";
import {
  buildIncidentsCsv,
  buildIncidentsGeoJson,
  getNextStepRecommendations,
} from "../utils/resqEngine";
import { SeverityIndicator, severityHexColor } from "./SeverityIndicator";

interface DashboardViewProps {
  lang: Language;
  incidents: DisasterIncident[];
  missions: RescueMission[];
  resources: RescueResource[];
  visionAnalyses: VisionAnalysisRecord[];
  savedAssessments: SavedAssessment[];
  notifications: AppNotification[];
  latestAgentRun: AgentWorkflowRun | null;
  aiConfigured: boolean;
  isOffline: boolean;
  onNavigateModule: (id: ModuleId) => void;
  onFocusIncidentOnMap: (incidentId: string) => void;
  onSelectIncidentForAgents: (incidentId: string) => void;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function DashboardView({
  lang,
  incidents,
  missions,
  resources,
  visionAnalyses,
  savedAssessments,
  notifications,
  latestAgentRun,
  aiConfigured,
  isOffline,
  onNavigateModule,
  onFocusIncidentOnMap,
  onSelectIncidentForAgents,
}: DashboardViewProps) {
  const totalAffected = incidents.reduce((sum, inc) => sum + inc.affectedPeopleEstimate, 0);
  const criticalCount = incidents.filter((inc) => inc.severity === "Critical").length;
  const activeMissionsCount = missions.filter((m) => m.stage !== "Completed").length;
  const totalAvailableUnits = resources.reduce(
    (sum, r) => sum + Math.max(0, r.totalQuantity - r.deployedQuantity),
    0
  );

  const nextSteps = getNextStepRecommendations({
    incidents,
    missions,
    resources,
    savedAssessments,
  });

  const severityCounts: { name: Severity; count: number; color: string }[] = (
    ["Critical", "High", "Moderate", "Low", "Unknown"] as Severity[]
  ).map((sev) => ({
    name: sev,
    count: incidents.filter((i) => i.severity === sev).length,
    color: severityHexColor(sev),
  }));

  const priorityIncidents = [...incidents]
    .sort((a, b) => {
      const rank: Record<Severity, number> = { Critical: 4, High: 3, Moderate: 2, Low: 1, Unknown: 0 };
      return rank[b.severity] - rank[a.severity] || b.affectedPeopleEstimate - a.affectedPeopleEstimate;
    })
    .slice(0, 4);

  const sortedTimeline = [...incidents].sort(
    (a, b) => new Date(b.timestampIso).getTime() - new Date(a.timestampIso).getTime()
  );

  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleQuickPdfExport = (inc: DisasterIncident) => {
    exportIncidentPdfReport({
      incident: inc,
      mission: missions.find((m) => m.incidentId === inc.id),
      vision: visionAnalyses.find((v) => v.id === inc.visionAnalysisId || v.linkedIncidentId === inc.id),
      agentRun: latestAgentRun?.incidentId === inc.id ? latestAgentRun : undefined,
      resources,
    });
    setExportNotice(`Prepared PDF dossier for ${inc.locality}.`);
  };

  return (
    <div className="space-y-5">
      {/* Welcome & Guided Quick-Start Banner */}
      <div className="bg-[#0C1A2E] border border-sky-400/20 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-cyan-300">
            <span>{t("appSubtitle", lang)}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-amber-300">{t("demoBadge", lang)} MODE</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>{t("gpsFreeBadge", lang)}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Welcome to RESQ-AI Command Centre
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
            {t("tagline", lang)} Start a guided 7-step disaster assessment or monitor Cuddalore district incidents, AI recommendations, and rescue operations below.
          </p>
        </div>

        {/* Prominent Start New Assessment CTA + Quick Shortcuts */}
        <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateModule("quickstart")}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs tracking-wide transition-colors whitespace-nowrap shadow-lg shadow-cyan-500/15"
          >
            <Sparkles className="h-4 w-4" />
            {t("startNewAssessment", lang)}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateModule("map")}
              className="touch-target inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#10223B] hover:bg-[#173255] border border-sky-400/20 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              {t("openMap", lang)}
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule("vision")}
              className="touch-target inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#10223B] hover:bg-[#173255] border border-sky-400/20 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <ScanEye className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              {t("analyzeImagery", lang)}
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule("help")}
              className="touch-target inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#10223B] hover:bg-[#173255] border border-sky-400/20 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <HelpCircle className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              How to Use
            </button>
          </div>
        </div>
      </div>

      {/* What Should I Do Next? Guidance Strip */}
      <section aria-label="Recommended Next Steps" className="bg-[#0C1A2E] border border-cyan-400/20 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              {t("whatNext", lang)}
            </h2>
            <p className="text-xs text-slate-400">
              Guided priorities automatically updated from current Cuddalore incidents, missions, and inventories.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateModule("incidents")}
            className="text-xs text-cyan-300 hover:text-cyan-200 font-medium"
          >
            Manage All Incidents →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {nextSteps.map((step) => (
            <div
              key={step.id}
              className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-semibold ${
                      step.urgency === "high" ? "text-orange-300" : "text-cyan-300"
                    }`}
                  >
                    {step.urgency === "high" ? "Priority Action" : "Recommended Step"}
                  </span>
                </div>
                <p className="text-sm font-semibold text-white">{step.title}</p>
                <p className="text-xs text-slate-400 leading-relaxed">{step.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateModule(step.targetModule)}
                className="inline-flex items-center justify-between px-3 py-2 rounded-lg bg-[#10223B] hover:bg-[#173255] border border-sky-400/25 text-xs font-medium text-cyan-200 transition-colors"
              >
                <span>{step.actionLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 6 Clean KPI Cards */}
      <section aria-label="Key Command Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigateModule("incidents")}
          className="text-left bg-[#0C1A2E] hover:border-cyan-400/40 border border-sky-400/15 rounded-xl p-4 space-y-2 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t("activeIncidents", lang)}</span>
            <ShieldAlert className="h-4 w-4 text-orange-400" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-white">{incidents.length}</p>
          <p className="text-[11px] text-amber-300/90">DEMO DATA · Cuddalore</p>
        </button>

        <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t("peopleAffected", lang)}</span>
            <Users className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-white">~{totalAffected}</p>
          <p className="text-[11px] text-slate-400">DEMO DATA · Est. exposure</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateModule("map")}
          className="text-left bg-[#0C1A2E] hover:border-cyan-400/40 border border-sky-400/15 rounded-xl p-4 space-y-2 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t("criticalLocations", lang)}</span>
            <MapPin className="h-4 w-4 text-red-400" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-red-400">{criticalCount}</p>
          <p className="text-[11px] text-slate-400">DEMO DATA · Immediate focus</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule("missions")}
          className="text-left bg-[#0C1A2E] hover:border-cyan-400/40 border border-sky-400/15 rounded-xl p-4 space-y-2 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t("rescueMissions", lang)}</span>
            <Navigation className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-white">{activeMissionsCount}</p>
          <p className="text-[11px] text-slate-400">
            {missions.filter((m) => !m.humanApproved).length} awaiting approval
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule("resources")}
          className="text-left bg-[#0C1A2E] hover:border-cyan-400/40 border border-sky-400/15 rounded-xl p-4 space-y-2 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t("availableResources", lang)}</span>
            <Package className="h-4 w-4 text-emerald-400" aria-hidden="true" />
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-emerald-300">{totalAvailableUnits}</p>
          <p className="text-[11px] text-slate-400">DEMO INVENTORY · {resources.length} pools</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule("saved")}
          className="text-left bg-[#0C1A2E] hover:border-cyan-400/40 border border-sky-400/15 rounded-xl p-4 space-y-2 transition-colors"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{t("aiStatus", lang)}</span>
            <Bot className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <p className="font-display text-base font-bold text-cyan-300 pt-1">
            {aiConfigured && !isOffline ? "AI Vision + Rules" : "Rule-Based Demo"}
          </p>
          <p className="text-[11px] text-slate-400">
            {savedAssessments.length} saved · {visionAnalyses.length} scans
          </p>
        </button>
      </section>

      {/* Emergency Alert Centre + Recent Reports & Export Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Emergency Alert Centre */}
        <div className="lg:col-span-7 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-400" />
              <h2 className="font-display text-base font-semibold text-white">
                Emergency Alert Centre (DEMO DATA)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule("monitoring")}
              className="text-xs text-cyan-300 hover:text-cyan-200 font-medium"
            >
              All Advisories →
            </button>
          </div>
          <div className="divide-y divide-sky-400/10">
            {notifications.slice(0, 3).map((alert) => (
              <div key={alert.id} className="py-2.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <SeverityIndicator severity={alert.severity} lang={lang} compact />
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {formatIstTime(alert.timestampIso)} IST
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-white">{alert.title}</p>
                  <p className="text-xs text-slate-400">{alert.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateModule(alert.targetModule)}
                  className="self-start sm:self-center px-3 py-1.5 rounded-lg bg-[#07111F] hover:bg-slate-800/70 border border-sky-400/20 text-xs text-cyan-300 font-medium whitespace-nowrap"
                >
                  Inspect
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Export Centre & Recent Saved Reports */}
        <div className="lg:col-span-5 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookmarkCheck className="h-4 w-4 text-cyan-400" />
                <h2 className="font-display text-base font-semibold text-white">
                  Recent Reports & Export Centre
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateModule("reports")}
                className="text-xs text-cyan-300 hover:text-cyan-200 font-medium"
              >
                Full Exports →
              </button>
            </div>

            <div className="space-y-2">
              {savedAssessments.slice(0, 2).map((sav) => {
                const inc = incidents.find((i) => i.id === sav.incidentId);
                return (
                  <div
                    key={sav.id}
                    className="bg-[#07111F] border border-sky-400/10 rounded-lg p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{sav.title}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {sav.taluk} · {sav.severity} · {formatIstTime(sav.savedAtIso)} IST
                      </p>
                    </div>
                    {inc && (
                      <button
                        type="button"
                        onClick={() => handleQuickPdfExport(inc)}
                        title="Export PDF report for this assessment"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-[11px] text-cyan-200 font-medium shrink-0"
                      >
                        <FileText className="h-3 w-3" />
                        PDF
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-sky-400/10">
            <button
              type="button"
              onClick={() => incidents[0] && handleQuickPdfExport(incidents[0])}
              className="touch-target inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#07111F] hover:bg-slate-800/70 border border-sky-400/20 text-xs text-slate-200 font-medium"
            >
              <FileText className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => {
                downloadTextFile("resq_ai_cuddalore_incidents.csv", buildIncidentsCsv(incidents), "text/csv");
                setExportNotice(`Exported ${incidents.length} incidents to CSV.`);
              }}
              className="touch-target inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#07111F] hover:bg-slate-800/70 border border-sky-400/20 text-xs text-slate-200 font-medium"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => {
                downloadTextFile(
                  "resq_ai_cuddalore_incidents.geojson",
                  buildIncidentsGeoJson(incidents),
                  "application/geo+json"
                );
                setExportNotice(`Exported ${incidents.length} incidents to GeoJSON.`);
              }}
              className="touch-target inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg bg-[#07111F] hover:bg-slate-800/70 border border-sky-400/20 text-xs text-slate-200 font-medium"
            >
              <Crosshair className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              GeoJSON
            </button>
          </div>
          {exportNotice && (
            <p role="status" aria-live="polite" className="text-[11px] text-emerald-300">
              {exportNotice}
            </p>
          )}
        </div>
      </div>

      {/* Middle Analytics & District Risk */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Severity Distribution Chart */}
        <div className="lg:col-span-5 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Disaster Severity Distribution
              </h2>
              <p className="text-xs text-slate-400">DEMO DATA · Across Cuddalore District incidents</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule("damage")}
              className="text-xs text-cyan-300 hover:text-cyan-200 font-medium"
            >
              Damage Engine →
            </button>
          </div>
          <div
            className="h-60 w-full"
            role="img"
            aria-label="Disaster Severity Distribution Bar Chart"
            aria-describedby="dashboard-severity-chart-desc"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={severityCounts} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" tick={{ fill: "#CBD5E1", fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "#CBD5E1", fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: "rgba(56,189,248,0.08)" }}
                  contentStyle={{
                    backgroundColor: "#07111F",
                    borderColor: "rgba(56,189,248,0.3)",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#F8FAFC",
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {severityCounts.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p id="dashboard-severity-chart-desc" className="sr-only">
            Incident severity counts:{" "}
            {severityCounts.map((s) => `${s.name} ${s.count}`).join(", ")}.
          </p>
        </div>

        {/* District-wide 8-Hub Risk Overview */}
        <div className="lg:col-span-7 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Cuddalore District Risk Overview (8 Taluk Sectors)
              </h2>
              <p className="text-xs text-slate-400">DEMO DATA · Rainfall (24h), elevation, and coastal exposure</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule("monitoring")}
              className="text-xs text-cyan-300 hover:text-cyan-200 font-medium"
            >
              Monitoring →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-sky-400/15 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Locality</th>
                  <th className="py-2 px-3 font-medium">Exposure</th>
                  <th className="py-2 px-3 font-medium text-right">Rainfall (24h)</th>
                  <th className="py-2 px-3 font-medium text-right">Temp</th>
                  <th className="py-2 pl-3 font-medium text-right">Risk Index (Demo)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/10">
                {CUDDALORE_HUBS.map((hub) => (
                  <tr key={hub.id} className="hover:bg-slate-800/35">
                    <td className="py-2 pr-3 font-medium text-slate-100">
                      {hub.name}{" "}
                      <span className="text-slate-400 font-normal">({hub.tamilName})</span>
                    </td>
                    <td className="py-2 px-3 text-slate-300">{hub.coastalExposure}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-cyan-300">
                      {hub.rainfallMm24h} mm
                    </td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-300">
                      {hub.temperatureC} °C
                    </td>
                    <td className="py-2 pl-3 text-right font-mono tabular-nums font-semibold">
                      <span
                        className={
                          hub.riskScore >= 75
                            ? "text-red-400"
                            : hub.riskScore >= 60
                            ? "text-orange-400"
                            : "text-emerald-400"
                        }
                      >
                        {hub.riskScore}/100
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bottom Operational Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Priority Rescue Locations */}
        <div className="lg:col-span-5 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Priority Rescue Locations</h2>
            <span className="text-xs text-amber-300">DEMO DATA</span>
          </div>
          <div className="divide-y divide-sky-400/10">
            {priorityIncidents.map((inc) => (
              <div key={inc.id} className="py-3 first:pt-1 last:pb-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <SeverityIndicator severity={inc.severity} lang={lang} />
                  <span className="font-mono tabular-nums text-[11px] text-slate-400">
                    ~{inc.affectedPeopleEstimate} affected · {inc.taluk}
                  </span>
                </div>
                <p className="text-sm font-medium text-slate-100">{inc.title}</p>
                <div className="flex items-center gap-3 pt-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onFocusIncidentOnMap(inc.id)}
                    className="text-cyan-300 hover:text-cyan-200 font-medium"
                  >
                    Locate on Map
                  </button>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <button
                    type="button"
                    onClick={() => onSelectIncidentForAgents(inc.id)}
                    className="text-slate-200 hover:text-white font-medium"
                  >
                    Run 5-Agent Plan
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Incident Activity & Mission Status */}
        <div className="lg:col-span-4 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Incident Activity Timeline</h2>
            <Activity className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {sortedTimeline.map((inc) => (
              <button
                key={inc.id}
                type="button"
                onClick={() => onFocusIncidentOnMap(inc.id)}
                className="w-full text-left p-3 rounded-lg bg-[#07111F] hover:bg-[#0D1D35] border border-sky-400/10 transition-colors space-y-1"
              >
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-mono tabular-nums">{formatIstTime(inc.timestampIso)} IST</span>
                  <span>{tDisaster(inc.disasterType, lang)}</span>
                </div>
                <p className="text-xs font-semibold text-slate-100">{inc.locality}</p>
                <p className="text-[11px] text-slate-400 truncate">
                  {inc.georefSource} · {inc.groundControlRef}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* AI Agent & Rescue Mission Status */}
        <div className="lg:col-span-3 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">AI Agent & Mission Status</h2>
              <button
                type="button"
                onClick={() => onNavigateModule("agents")}
                className="text-xs text-cyan-300 hover:text-cyan-200"
              >
                Agents →
              </button>
            </div>

            <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 space-y-1.5 text-xs">
              <p className="text-slate-400 font-medium">Five-Agent AI Status</p>
              {latestAgentRun ? (
                <>
                  <p className="text-cyan-300 font-semibold">{latestAgentRun.mode}</p>
                  <p className="text-slate-200 leading-relaxed line-clamp-3">
                    {latestAgentRun.combinedRecommendation}
                  </p>
                </>
              ) : (
                <p className="text-slate-300 leading-relaxed">
                  All 5 agents standing by to evaluate any Cuddalore incident and explain priorities.
                </p>
              )}
              <button
                type="button"
                onClick={() => onNavigateModule("agents")}
                className="mt-1 text-cyan-300 hover:text-cyan-200 font-medium"
              >
                Open Agent Command →
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-400">Active Rescue Missions</p>
              {missions.slice(0, 2).map((mis) => (
                <button
                  key={mis.id}
                  type="button"
                  onClick={() => onNavigateModule("missions")}
                  className="w-full text-left p-2.5 rounded-lg bg-[#07111F] hover:bg-[#0D1D35] border border-sky-400/10 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-cyan-300">{mis.code}</span>
                    <span className="text-slate-300 font-medium">{mis.stage}</span>
                  </div>
                  <p className="text-xs font-medium text-slate-100 truncate">{mis.title}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-sky-400/10 text-[11px] text-slate-400">
            Active Missions: <span className="font-mono text-slate-200">{activeMissionsCount}</span> · Human approval required
          </div>
        </div>
      </div>
    </div>
  );
}
