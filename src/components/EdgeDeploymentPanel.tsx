import { Activity, ArrowRight, Cpu, Gauge } from "lucide-react";
import { useState } from "react";
import { SIMULATED_EDGE_PIPELINE_PRESETS } from "../data/cuddaloreConstants";

export function EdgeDeploymentPanel() {
  const [presetId, setPresetId] = useState<"balanced" | "high_res" | "low_power">("balanced");

  const activePreset =
    SIMULATED_EDGE_PIPELINE_PRESETS.find((p) => p.id === presetId) ??
    SIMULATED_EDGE_PIPELINE_PRESETS[0];

  const totalLatencyMs = Number(
    activePreset.stages.reduce((sum, s) => sum + s.latencyMs, 0).toFixed(1)
  );

  return (
    <section
      aria-labelledby="edge-deployment-heading"
      className="bg-[#0C1A2E] border border-amber-400/25 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-sky-400/15 pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-200">
            <Cpu className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span>SIMULATED JETSON ORIN NANO PIPELINE (DEMO BENCHMARK)</span>
          </div>
          <h2
            id="edge-deployment-heading"
            className="font-display text-base sm:text-lg font-bold text-white"
          >
            Edge Deployment Pipeline
          </h2>
          <p className="text-xs text-slate-300">
            Simulated on-device UAV processing stages showing Capture, Decode, YOLO Inference, Pinhole Georeferencing, and GeoJSON Output. Values below are simulated benchmarks, not live hardware telemetry.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Simulated Jetson edge pipeline profiles"
          className="flex flex-wrap gap-1.5"
        >
          {SIMULATED_EDGE_PIPELINE_PRESETS.map((preset) => {
            const selected = preset.id === activePreset.id;
            return (
              <button
                key={preset.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setPresetId(preset.id)}
                className={`touch-target px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  selected
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                    : "bg-[#07111F] border-sky-400/20 text-slate-300 hover:text-white"
                }`}
              >
                {preset.label.replace(" (Simulated)", "")}
              </button>
            );
          })}
        </div>
      </div>

      {/* Simulated KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
          <p className="text-slate-300 flex items-center gap-1.5">
            <Gauge className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            Simulated Throughput
          </p>
          <p className="font-mono tabular-nums text-lg font-bold text-cyan-300 mt-1">
            {activePreset.fps.toFixed(1)} FPS
          </p>
          <p className="text-[11px] text-amber-200 mt-0.5">SIMULATED</p>
        </div>

        <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
          <p className="text-slate-300 flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            End-to-End Latency
          </p>
          <p className="font-mono tabular-nums text-lg font-bold text-emerald-300 mt-1">
            {totalLatencyMs} ms
          </p>
          <p className="text-[11px] text-amber-200 mt-0.5">SIMULATED</p>
        </div>

        <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
          <p className="text-slate-300">Power Envelope</p>
          <p className="font-mono tabular-nums text-lg font-bold text-white mt-1">
            {activePreset.powerWatts} W
          </p>
          <p className="text-[11px] text-slate-300 mt-0.5">Orin Nano Mode (Simulated)</p>
        </div>

        <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
          <p className="text-slate-300">Unified Memory</p>
          <p className="font-mono tabular-nums text-lg font-bold text-white mt-1">
            {activePreset.vramGb.toFixed(1)} / 8.0 GB
          </p>
          <p className="text-[11px] text-slate-300 mt-0.5">TensorRT Buffer (Simulated)</p>
        </div>
      </div>

      {/* 5-Stage Edge Pipeline Cards */}
      <ol
        aria-label="Simulated Jetson 5-stage edge inference pipeline"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
      >
        {activePreset.stages.map((stage, idx) => (
          <li
            key={stage.id}
            className="relative bg-[#07111F] border border-sky-400/15 rounded-lg p-3 flex flex-col justify-between gap-2"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{stage.label}</span>
                {idx < activePreset.stages.length - 1 && (
                  <ArrowRight className="hidden lg:inline h-3.5 w-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                )}
              </div>
              <p className="text-[11px] font-mono text-cyan-300">{stage.hardwareBlock}</p>
              <p className="text-xs text-slate-300 leading-relaxed">{stage.detail}</p>
            </div>
            <div className="pt-2 border-t border-sky-400/10 flex items-center justify-between text-[11px]">
              <span className="text-amber-200 font-medium">SIMULATED</span>
              <span className="font-mono tabular-nums font-semibold text-white">
                {stage.latencyMs.toFixed(1)} ms
              </span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
