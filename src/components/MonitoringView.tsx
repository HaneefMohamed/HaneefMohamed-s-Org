import { CloudRain, Info, RadioTower } from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CUDDALORE_HUBS } from "../data/cuddaloreSeed";
import {
  DisasterIncident,
  DisasterType,
  Language,
  MonitoringBulletin,
} from "../types/resq";
import { formatIstDateTime } from "../utils/localization";
import { SeverityIndicator } from "./SeverityIndicator";

interface MonitoringViewProps {
  lang: Language;
  incidents: DisasterIncident[];
  bulletins: MonitoringBulletin[];
}

const SUPPORTED_HAZARDS: DisasterType[] = [
  "Flood",
  "Cyclone",
  "Heavy Rainfall",
  "Coastal Inundation",
  "Storm Surge",
  "Waterlogging",
  "Infrastructure Damage",
];

export function MonitoringView({ lang, incidents, bulletins }: MonitoringViewProps) {
  const [hazardFilter, setHazardFilter] = useState<DisasterType | "All">("All");

  const filteredBulletins = bulletins.filter(
    (b) => hazardFilter === "All" || b.disasterType === hazardFilter
  );

  return (
    <div className="space-y-4">
      {/* Honest Agency Attribution Banner */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs">
          <h1 className="font-display text-lg font-bold text-white">
            Cuddalore Disaster Monitoring & Agency Context (DEMO DATA)
          </h1>
          <p className="text-amber-100/90 leading-relaxed">
            No live external telemetry feed is connected in this demonstration environment. Bulletins below are illustrative samples modeled on Indian disaster management workflows (IMD, CWC, NDMA, TNSDMA, Cuddalore District Administration, ISRO/NRSC Bhuvan, Survey of India).
          </p>
        </div>
      </div>

      {/* Hazard Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter bulletins by hazard type">
        <button
          type="button"
          aria-pressed={hazardFilter === "All"}
          onClick={() => setHazardFilter("All")}
          className={`touch-target px-3 py-1.5 rounded-lg text-xs font-medium border ${
            hazardFilter === "All"
              ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
              : "bg-[#0C1A2E] border-sky-400/15 text-slate-300"
          }`}
        >
          All Hazards ({bulletins.length})
        </button>
        {SUPPORTED_HAZARDS.map((h) => (
          <button
            key={h}
            type="button"
            aria-pressed={hazardFilter === h}
            onClick={() => setHazardFilter(h)}
            className={`touch-target px-3 py-1.5 rounded-lg text-xs font-medium border ${
              hazardFilter === h
                ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                : "bg-[#0C1A2E] border-sky-400/15 text-slate-300 hover:text-white"
            }`}
          >
            {h}
          </button>
        ))}
      </div>

      {/* Rainfall & Risk Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                24-Hour Illustrative Rainfall & Risk Index (Cuddalore Hubs)
              </h2>
              <p className="text-xs text-slate-400">DEMO DATA · Millimetres (mm) & Risk Score</p>
            </div>
            <CloudRain className="h-4 w-4 text-cyan-400" />
          </div>
          <div
            className="h-64 w-full"
            role="img"
            aria-label="24-Hour Illustrative Rainfall and Risk Index by Cuddalore Hub"
            aria-describedby="monitoring-rainfall-chart-desc"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={CUDDALORE_HUBS} margin={{ top: 8, right: 10, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" tick={{ fill: "#CBD5E1", fontSize: 11 }} axisLine={false} tickLine={false} />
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
                <Bar dataKey="rainfallMm24h" name="Rainfall (mm)" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="riskScore" name="Demo Risk Index" fill="#F97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p id="monitoring-rainfall-chart-desc" className="sr-only">
            Illustrative 24-hour rainfall and risk index across Cuddalore hubs:{" "}
            {CUDDALORE_HUBS.map((h) => `${h.name}: ${h.rainfallMm24h} mm, risk ${h.riskScore}`).join("; ")}.
          </p>
        </div>

        {/* Indian Agency Reference Matrix */}
        <div className="lg:col-span-5 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">
              Agency Reference Framework
            </h2>
            <RadioTower className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="divide-y divide-sky-400/10 text-xs">
            {[
              ["IMD", "Cyclone track, heavy rainfall & storm surge advisories", "Demo Sample Only"],
              ["CWC", "Vellar, Gadilam & Coleroon basin river gauge thresholds", "Demo Sample Only"],
              ["NDMA / TNSDMA", "State disaster response SOPs & shelter activation", "Reference Protocol"],
              ["Cuddalore District Admin", "DEOC command, taluk revenue & rescue coordination", "Demo Drill Mode"],
              ["ISRO / NRSC Bhuvan", "Satellite flood-inundation & land-use masks", "Demo Overlay"],
              ["Survey of India", "Topographic & ground-control reference benchmarks", "Reference Grid"],
            ].map(([org, role, status]) => (
              <div key={org} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-100">{org}</p>
                  <p className="text-[11px] text-slate-400">{role}</p>
                </div>
                <span className="font-mono text-[11px] text-amber-300 whitespace-nowrap">{status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Alert History & Geographic Impact */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">
            Illustrative Bulletin & Alert History ({filteredBulletins.length})
          </h2>
          <div className="space-y-2.5">
            {filteredBulletins.map((b) => (
              <div
                key={b.id}
                className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <SeverityIndicator severity={b.severity} lang={lang} />
                    <span className="font-semibold text-cyan-300">{b.agency}</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-slate-300">{b.taluk} Taluk</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatIstDateTime(b.issuedAtIso)}
                  </span>
                </div>
                <p className="text-sm font-semibold text-white">{b.title}</p>
                <p className="text-xs text-slate-300 leading-relaxed">{b.summary}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">
            Geographic Impact Snapshot
          </h2>
          <div className="divide-y divide-sky-400/10 text-xs">
            {incidents.map((inc) => (
              <div key={inc.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-100 truncate">{inc.locality}</p>
                  <p className="text-[11px] text-slate-400">
                    {inc.taluk} · {inc.disasterType} · {inc.affectedAreaSqKm.toFixed(2)} km²
                  </p>
                </div>
                <SeverityIndicator severity={inc.severity} lang={lang} compact />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
