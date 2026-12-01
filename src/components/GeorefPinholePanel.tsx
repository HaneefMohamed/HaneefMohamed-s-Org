import { Camera, CheckCircle2, Ruler, ShieldAlert } from "lucide-react";
import { useState } from "react";
import {
  evaluatePositionalAccuracy,
  georeferencePinholePixel,
  PinholeGeorefResult,
} from "../utils/georefPinhole";
import { CAMERA_PARAM_BOUNDS, validateCameraParameters } from "../utils/security";

interface GeorefPinholePanelProps {
  anchorLat: number;
  anchorLng: number;
  onApplyProjectedCoords: (lat: number, lng: number) => void;
}

const SAMPLE_VALIDATION_CHECKPOINTS = [
  {
    label: "GCL-01 Devanampattinam",
    predictedLat: 11.74354,
    predictedLng: 79.78622,
    actualLat: 11.7435,
    actualLng: 79.7862,
  },
  {
    label: "GCL-02 Silver Beach",
    predictedLat: 11.73765,
    predictedLng: 79.78485,
    actualLat: 11.7376,
    actualLng: 79.7848,
  },
  {
    label: "GCL-03 Panruti SH-9",
    predictedLat: 11.76627,
    predictedLng: 79.58914,
    actualLat: 11.7662,
    actualLng: 79.5891,
  },
];

export function GeorefPinholePanel({
  anchorLat,
  anchorLng,
  onApplyProjectedCoords,
}: GeorefPinholePanelProps) {
  const [altitudeMeters, setAltitudeMeters] = useState("120");
  const [pitchDeg, setPitchDeg] = useState("65");
  const [headingDeg, setHeadingDeg] = useState("45");
  const [focalLengthPx, setFocalLengthPx] = useState("850");
  const [imageWidthPx, setImageWidthPx] = useState("1920");
  const [imageHeightPx, setImageHeightPx] = useState("1080");
  const [pixelX, setPixelX] = useState("1120");
  const [pixelY, setPixelY] = useState("420");
  const [projectionResult, setProjectionResult] = useState<PinholeGeorefResult | null>(null);
  const [paramErrors, setParamErrors] = useState<string[]>([]);

  const accuracyReport = evaluatePositionalAccuracy(SAMPLE_VALIDATION_CHECKPOINTS, 10);

  const handleComputeProjection = () => {
    const params = {
      cameraLat: anchorLat,
      cameraLng: anchorLng,
      altitudeMeters: Number(altitudeMeters),
      pitchDeg: Number(pitchDeg),
      headingDeg: Number(headingDeg),
      pixelX: Number(pixelX),
      pixelY: Number(pixelY),
      imageWidthPx: Number(imageWidthPx),
      imageHeightPx: Number(imageHeightPx),
      focalLengthPx: Number(focalLengthPx),
    };

    const check = validateCameraParameters(params);
    if (!check.valid) {
      setParamErrors(check.errors);
      setProjectionResult(null);
      return;
    }

    setParamErrors([]);
    const res = georeferencePinholePixel(params);
    setProjectionResult(res);
  };

  return (
    <section
      aria-labelledby="pinhole-georef-heading"
      className="bg-[#0C1A2E] border border-sky-400/20 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/15 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>3D Pinhole Camera Ray-Plane Projection & 10 m Validation</span>
          </div>
          <h2 id="pinhole-georef-heading" className="font-display text-base font-bold text-white">
            GPS-Free Camera Projection Calculator
          </h2>
          <p className="text-xs text-slate-300">
            Projects a clicked UAV/camera pixel onto Cuddalore ground coordinates using altitude, pitch, heading, and focal length. Camera parameters are strictly bounds-checked.
          </p>
        </div>

        <div className="bg-[#07111F] border border-emerald-400/30 rounded-lg px-3 py-2 text-xs">
          <p className="text-slate-300 flex items-center gap-1.5">
            <Ruler className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            10 m Accuracy Eval (Demo GCL Set)
          </p>
          <p className="font-mono tabular-nums font-bold text-emerald-300 mt-0.5">
            Mean Error: {accuracyReport.meanErrorMeters.toFixed(2)} m ·{" "}
            {accuracyReport.passed ? "PASS (≤ 10 m)" : "FAIL (> 10 m)"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 text-xs">
        <div>
          <label htmlFor="pinhole-alt" className="block text-slate-300 font-medium mb-1">
            Alt (m)
          </label>
          <input
            id="pinhole-alt"
            type="number"
            min={CAMERA_PARAM_BOUNDS.altitudeMeters.min}
            max={CAMERA_PARAM_BOUNDS.altitudeMeters.max}
            value={altitudeMeters}
            onChange={(e) => setAltitudeMeters(e.target.value)}
            className="touch-target w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
          />
        </div>
        <div>
          <label htmlFor="pinhole-pitch" className="block text-slate-300 font-medium mb-1">
            Pitch (°)
          </label>
          <input
            id="pinhole-pitch"
            type="number"
            min={CAMERA_PARAM_BOUNDS.pitchDeg.min}
            max={CAMERA_PARAM_BOUNDS.pitchDeg.max}
            value={pitchDeg}
            onChange={(e) => setPitchDeg(e.target.value)}
            className="touch-target w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
          />
        </div>
        <div>
          <label htmlFor="pinhole-heading" className="block text-slate-300 font-medium mb-1">
            Heading (°)
          </label>
          <input
            id="pinhole-heading"
            type="number"
            min={CAMERA_PARAM_BOUNDS.headingDeg.min}
            max={CAMERA_PARAM_BOUNDS.headingDeg.max}
            value={headingDeg}
            onChange={(e) => setHeadingDeg(e.target.value)}
            className="touch-target w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
          />
        </div>
        <div>
          <label htmlFor="pinhole-focal" className="block text-slate-300 font-medium mb-1">
            Focal (px)
          </label>
          <input
            id="pinhole-focal"
            type="number"
            min={CAMERA_PARAM_BOUNDS.focalLengthPx.min}
            max={CAMERA_PARAM_BOUNDS.focalLengthPx.max}
            value={focalLengthPx}
            onChange={(e) => setFocalLengthPx(e.target.value)}
            className="touch-target w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
          />
        </div>
        <div>
          <label htmlFor="pinhole-w" className="block text-slate-300 font-medium mb-1">
            Width (px)
          </label>
          <input
            id="pinhole-w"
            type="number"
            min={CAMERA_PARAM_BOUNDS.imageDimPx.min}
            max={CAMERA_PARAM_BOUNDS.imageDimPx.max}
            value={imageWidthPx}
            onChange={(e) => setImageWidthPx(e.target.value)}
            className="touch-target w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
          />
        </div>
        <div>
          <label htmlFor="pinhole-h" className="block text-slate-300 font-medium mb-1">
            Height (px)
          </label>
          <input
            id="pinhole-h"
            type="number"
            min={CAMERA_PARAM_BOUNDS.imageDimPx.min}
            max={CAMERA_PARAM_BOUNDS.imageDimPx.max}
            value={imageHeightPx}
            onChange={(e) => setImageHeightPx(e.target.value)}
            className="touch-target w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
          />
        </div>
        <div>
          <label htmlFor="pinhole-px" className="block text-slate-300 font-medium mb-1">
            Pixel X
          </label>
          <input
            id="pinhole-px"
            type="number"
            min={0}
            max={CAMERA_PARAM_BOUNDS.imageDimPx.max}
            value={pixelX}
            onChange={(e) => setPixelX(e.target.value)}
            className="touch-target w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
          />
        </div>
        <div>
          <label htmlFor="pinhole-py" className="block text-slate-300 font-medium mb-1">
            Pixel Y
          </label>
          <input
            id="pinhole-py"
            type="number"
            min={0}
            max={CAMERA_PARAM_BOUNDS.imageDimPx.max}
            value={pixelY}
            onChange={(e) => setPixelY(e.target.value)}
            className="touch-target w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleComputeProjection}
          className="touch-target inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors"
        >
          Compute Ground Projection
        </button>

        {projectionResult?.ok && (
          <button
            type="button"
            onClick={() => onApplyProjectedCoords(projectionResult.lat, projectionResult.lng)}
            className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 font-semibold text-xs transition-colors"
          >
            Apply Projected Coordinates ({projectionResult.lat.toFixed(5)}°, {projectionResult.lng.toFixed(5)}°)
          </button>
        )}
      </div>

      {paramErrors.length > 0 && (
        <div
          role="alert"
          className="bg-red-500/10 border border-red-500/35 rounded-lg p-3 text-xs text-red-200 space-y-1"
        >
          <p className="font-semibold flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            Invalid Camera Parameters
          </p>
          <ul className="list-disc pl-5 space-y-0.5">
            {paramErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {projectionResult && !projectionResult.ok && (
        <div
          role="alert"
          className="bg-red-500/10 border border-red-500/35 rounded-lg p-3 text-xs text-red-200 flex items-center gap-2"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{projectionResult.reason}</span>
        </div>
      )}

      {projectionResult?.ok && (
        <div
          role="status"
          aria-live="polite"
          className="bg-emerald-500/10 border border-emerald-500/35 rounded-lg p-3 text-xs text-emerald-200 flex flex-wrap items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            Projected WGS84: {projectionResult.lat.toFixed(6)}° N, {projectionResult.lng.toFixed(6)}° E
          </span>
          <span className="font-mono tabular-nums text-slate-200">
            Offset: {projectionResult.northOffsetMeters} m N / {projectionResult.eastOffsetMeters} m E · GSD{" "}
            {projectionResult.gsdMetersPerPx} m/px
          </span>
        </div>
      )}
    </section>
  );
}
