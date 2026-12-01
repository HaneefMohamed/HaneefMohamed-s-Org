import { CheckCircle2, Clock, ShieldCheck } from "lucide-react";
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
import { DisasterIncident, Language, Severity, VerificationStatus } from "../types/resq";
import { formatAreaSqKm, formatIstDateTime } from "../utils/localization";
import { SeverityIndicator, severityHexColor } from "./SeverityIndicator";

interface DamageAssessmentViewProps {
  lang: Language;
  incidents: DisasterIncident[];
  onUpdateVerification: (incidentId: string, status: VerificationStatus, reviewer: string) => void;
  onSendToAgents: (incidentId: string) => void;
}

export function DamageAssessmentView({
  lang,
  incidents,
  onUpdateVerification,
  onSendToAgents,
}: DamageAssessmentViewProps) {
  const [selectedSeverity, setSelectedSeverity] = useState<Severity | "All">("All");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const filtered = incidents.filter(
    (inc) => selectedSeverity === "All" || inc.severity === selectedSeverity
  );

  const areaByTaluk = incidents.reduce<Record<string, { taluk: string; sqKm: number; severity: Severity }>>(
    (acc, inc) => {
      if (!acc[inc.taluk]) {
        acc[inc.taluk] = { taluk: inc.taluk, sqKm: 0, severity: inc.severity };
      }
      acc[inc.taluk].sqKm = Number((acc[inc.taluk].sqKm + inc.affectedAreaSqKm).toFixed(2));
      return acc;
    },
    {}
  );
  const chartData = Object.values(areaByTaluk);

  return (
    <div className="space-y-4">
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Damage Assessment Engine</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            DEMO DATA · Building, road, flood depth, coastal inundation, and human verification log
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter assessments by severity">
          {(["All", "Critical", "High", "Moderate", "Low", "Unknown"] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              aria-pressed={selectedSeverity === sev}
              onClick={() => setSelectedSeverity(sev)}
              className={`touch-target px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                selectedSeverity === sev
                  ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                  : "bg-[#07111F] border-sky-400/15 text-slate-300 hover:text-white"
              }`}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="bg-emerald-500/10 border border-emerald-400/35 rounded-xl px-4 py-2.5 text-xs text-emerald-200"
        >
          {statusMessage}
        </div>
      )}

      {/* Affected Area Chart + Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4">
          <h2 className="font-display text-base font-semibold text-white mb-1">
            Estimated Affected Area by Taluk (km²)
          </h2>
          <p className="text-xs text-slate-400 mb-3">DEMO DATA · Illustrative impact footprint</p>
          <div
            className="h-56 w-full"
            role="img"
            aria-label="Estimated Affected Area by Taluk Bar Chart"
            aria-describedby="damage-taluk-chart-desc"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="taluk" tick={{ fill: "#CBD5E1", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#CBD5E1", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#07111F",
                    borderColor: "rgba(56,189,248,0.3)",
                    borderRadius: "8px",
                    fontSize: "12px",
                    color: "#F8FAFC",
                  }}
                />
                <Bar dataKey="sqKm" name="Affected Area (km²)" radius={[5, 5, 0, 0]}>
                  {chartData.map((item) => (
                    <Cell key={item.taluk} fill={severityHexColor(item.severity)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p id="damage-taluk-chart-desc" className="sr-only">
            Estimated affected area by taluk:{" "}
            {chartData.map((d) => `${d.taluk} ${d.sqKm} square kilometres`).join(", ")}.
          </p>
        </div>

        <div className="lg:col-span-5 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">Human Verification Queue</h2>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10">
              <p className="text-[11px] text-slate-400">Approved</p>
              <p className="font-mono tabular-nums text-xl font-bold text-emerald-400 mt-1">
                {incidents.filter((i) => i.verificationStatus === "Approved").length}
              </p>
            </div>
            <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10">
              <p className="text-[11px] text-slate-400">Under Review</p>
              <p className="font-mono tabular-nums text-xl font-bold text-amber-300 mt-1">
                {incidents.filter((i) => i.verificationStatus === "Under Review").length}
              </p>
            </div>
            <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10">
              <p className="text-[11px] text-slate-400">Unverified</p>
              <p className="font-mono tabular-nums text-xl font-bold text-orange-400 mt-1">
                {incidents.filter((i) => i.verificationStatus === "Unverified").length}
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed pt-1">
            Flood depth indicators are shown only when supplied by valid observation or gauge reference; unmeasured sites remain marked as Unknown.
          </p>
        </div>
      </div>

      {/* Assessment Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((inc) => (
          <article
            key={inc.id}
            className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-col justify-between space-y-3"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <SeverityIndicator severity={inc.severity} lang={lang} />
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-300">
                  {inc.verificationStatus === "Approved" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                  )}
                  {inc.verificationStatus}
                </span>
              </div>

              <div className="flex gap-3">
                {inc.imageUrl && (
                  <img
                    src={inc.imageUrl}
                    alt={inc.locality}
                    referrerPolicy="no-referrer"
                    className="h-20 w-28 rounded-lg object-cover shrink-0 border border-sky-400/15"
                  />
                )}
                <div className="min-w-0">
                  <h3 className="font-display text-base font-semibold text-white">{inc.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {inc.locality} · {inc.taluk} · {formatIstDateTime(inc.timestampIso)}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="bg-[#07111F] rounded-lg p-2 border border-sky-400/10">
                  <dt className="text-slate-400">Building Damage</dt>
                  <dd className="text-slate-100 font-medium mt-0.5">{inc.buildingDamageLevel}</dd>
                </div>
                <div className="bg-[#07111F] rounded-lg p-2 border border-sky-400/10">
                  <dt className="text-slate-400">Road Access</dt>
                  <dd className="text-slate-100 font-medium mt-0.5">{inc.roadAccessibility}</dd>
                </div>
                <div className="bg-[#07111F] rounded-lg p-2 border border-sky-400/10">
                  <dt className="text-slate-400">Flood Depth</dt>
                  <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                    {inc.floodDepthMeters !== null ? `${inc.floodDepthMeters} m` : "Unknown"}
                  </dd>
                </div>
                <div className="bg-[#07111F] rounded-lg p-2 border border-sky-400/10">
                  <dt className="text-slate-400">Coastal Surge</dt>
                  <dd className="text-slate-100 font-medium mt-0.5">
                    {inc.coastalInundationRisk ? "Exposed" : "Low / Inland"}
                  </dd>
                </div>
                <div className="bg-[#07111F] rounded-lg p-2 border border-sky-400/10">
                  <dt className="text-slate-400">Affected Area</dt>
                  <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                    {formatAreaSqKm(inc.affectedAreaSqKm)}
                  </dd>
                </div>
                <div className="bg-[#07111F] rounded-lg p-2 border border-sky-400/10">
                  <dt className="text-slate-400">Est. Population</dt>
                  <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                    ~{inc.affectedPeopleEstimate}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-slate-300 leading-relaxed">
                <span className="text-slate-400">Infrastructure:</span> {inc.infrastructureImpact}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-400/10 text-xs">
              <div className="flex items-center gap-2">
                {inc.verificationStatus !== "Approved" && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateVerification(inc.id, "Approved", "Duty Officer (Verified in Console)");
                      setStatusMessage(`Marked "${inc.title}" as Approved.`);
                    }}
                    className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-medium hover:bg-emerald-500/25 transition-colors"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Approve Assessment
                  </button>
                )}
                {inc.verificationStatus === "Unverified" && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateVerification(inc.id, "Under Review", "Duty Officer");
                      setStatusMessage(`Marked "${inc.title}" as Under Review.`);
                    }}
                    className="touch-target px-2.5 py-1.5 rounded-lg bg-[#10223B] border border-sky-400/20 text-slate-200 hover:text-white"
                  >
                    Mark Under Review
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onSendToAgents(inc.id)}
                className="text-cyan-300 hover:text-cyan-200 font-medium"
              >
                Run 5-Agent Assessment →
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
