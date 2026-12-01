import { Globe, Languages, RotateCcw, WifiOff } from "lucide-react";
import { useState } from "react";
import { Language } from "../types/resq";

interface SettingsViewProps {
  lang: Language;
  onChangeLanguage: (lang: Language) => void;
  offlineSimulated: boolean;
  onToggleOfflineSim: (val: boolean) => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  lang,
  onChangeLanguage,
  offlineSimulated,
  onToggleOfflineSim,
  onResetDemoData,
}: SettingsViewProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4">
        <h1 className="font-display text-xl font-bold text-white">
          System Settings & Localisation
        </h1>
        <p className="text-xs text-slate-300 mt-0.5">
          Configure Tamil / English display, Indian localisation standards, offline resilience testing, and local data storage.
        </p>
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

      {/* Language Switcher */}
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Languages className="h-4 w-4 text-cyan-400" />
          <h2 className="font-display text-base font-semibold text-white">
            Interface Language (English / தமிழ்)
          </h2>
        </div>
        <p className="text-xs text-slate-400">
          Switch between English and Tamil operational labels across navigation, severity indicators, and command headers.
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1" role="group" aria-label="Interface language selection">
          <button
            type="button"
            aria-pressed={lang === "en"}
            onClick={() => {
              onChangeLanguage("en");
              setStatusMessage("Interface language set to English (India).");
            }}
            className={`touch-target px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              lang === "en"
                ? "bg-cyan-500 text-slate-950 border-cyan-400"
                : "bg-[#07111F] text-slate-200 border-sky-400/20 hover:border-cyan-400/40"
            }`}
          >
            English (India)
          </button>
          <button
            type="button"
            aria-pressed={lang === "ta"}
            onClick={() => {
              onChangeLanguage("ta");
              setStatusMessage("Interface language set to Tamil (தமிழ்).");
            }}
            className={`touch-target px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              lang === "ta"
                ? "bg-cyan-500 text-slate-950 border-cyan-400"
                : "bg-[#07111F] text-slate-200 border-sky-400/20 hover:border-cyan-400/40"
            }`}
          >
            தமிழ் (Tamil Nadu)
          </button>
        </div>
      </div>

      {/* Indian Localisation Standards */}
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-cyan-400" />
          <h2 className="font-display text-base font-semibold text-white">
            Indian Operational Localisation Standards
          </h2>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10">
            <dt className="text-slate-400">Jurisdiction</dt>
            <dd className="text-slate-100 font-medium mt-0.5">Cuddalore District, Tamil Nadu</dd>
          </div>
          <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10">
            <dt className="text-slate-400">Time Zone & Format</dt>
            <dd className="font-mono text-slate-100 mt-0.5">IST (UTC+05:30) · 24-hour</dd>
          </div>
          <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10">
            <dt className="text-slate-400">Date Standard</dt>
            <dd className="font-mono text-slate-100 mt-0.5">DD-MM-YYYY</dd>
          </div>
          <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10">
            <dt className="text-slate-400">Distance & Area</dt>
            <dd className="text-slate-100 font-medium mt-0.5">metres / km · m² / km²</dd>
          </div>
          <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10">
            <dt className="text-slate-400">Temperature & Currency</dt>
            <dd className="text-slate-100 font-medium mt-0.5">Celsius (°C) · Indian Rupee (₹)</dd>
          </div>
          <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10">
            <dt className="text-slate-400">Location Architecture</dt>
            <dd className="text-emerald-300 font-medium mt-0.5">GPS-Free (Zero Device Tracking)</dd>
          </div>
        </dl>
      </div>

      {/* Offline & Local Storage Management */}
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <WifiOff className="h-4 w-4 text-orange-400" />
          <h2 className="font-display text-base font-semibold text-white">
            Offline Resilience & Local Storage Controls
          </h2>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#07111F] border border-sky-400/15 rounded-lg p-3.5 text-xs">
          <div>
            <p className="font-semibold text-slate-100">Simulate Offline Mode (Graceful Degradation Test)</p>
            <p className="text-slate-400 mt-0.5">
              Tests local-only operation: switches Geospatial Map to local schematic vector fallback and keeps all forms/agents working locally.
            </p>
          </div>
          <button
            type="button"
            aria-pressed={offlineSimulated}
            onClick={() => {
              const next = !offlineSimulated;
              onToggleOfflineSim(next);
              setStatusMessage(`Offline simulation turned ${next ? "ON" : "OFF"}.`);
            }}
            className={`touch-target px-3.5 py-2 rounded-lg font-semibold border transition-colors whitespace-nowrap ${
              offlineSimulated
                ? "bg-orange-500/20 border-orange-400 text-orange-200"
                : "bg-[#10223B] border-sky-400/25 text-slate-200"
            }`}
          >
            {offlineSimulated ? "Offline Simulation: ON" : "Enable Offline Simulation"}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#07111F] border border-sky-400/15 rounded-lg p-3.5 text-xs">
          <div>
            <p className="font-semibold text-slate-100">Reset Demonstration Dataset</p>
            <p className="text-slate-300 mt-0.5">
              Clears locally saved custom incidents, missions, and resource edits and restores the Cuddalore baseline demo state.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onResetDemoData();
              setStatusMessage("Restored Cuddalore baseline demonstration dataset.");
            }}
            className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-500/15 border border-red-400/35 text-red-200 hover:bg-red-500/25 font-semibold whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Demo Data
          </button>
        </div>
      </div>
    </div>
  );
}
