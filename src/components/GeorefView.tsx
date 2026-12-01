import { CheckCircle2, Crosshair, MapPin, ShieldAlert, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import {
  CUDDALORE_BOUNDS,
  CUDDALORE_HUBS,
  GROUND_CONTROL_LANDMARKS,
  SAMPLE_MEDIA_ASSETS,
} from "../data/cuddaloreSeed";
import {
  DisasterIncident,
  DisasterType,
  GeorefSource,
  LocationConfidence,
  Severity,
} from "../types/resq";
import { inferNearestTaluk, validateCuddaloreCoordinates } from "../utils/resqEngine";
import { sanitizeTextInput, validateImageUpload } from "../utils/security";
import { GeorefPinholePanel } from "./GeorefPinholePanel";

interface GeorefViewProps {
  initialCoords?: { lat: number; lng: number } | null;
  initialMedia?: { url: string; locality: string; visionId?: string } | null;
  onSaveIncident: (incident: DisasterIncident) => void;
  onNavigateToMap: (incidentId: string) => void;
}

export function GeorefView({
  initialCoords,
  initialMedia,
  onSaveIncident,
  onNavigateToMap,
}: GeorefViewProps) {
  const [title, setTitle] = useState("");
  const [latInput, setLatInput] = useState(
    initialCoords ? String(initialCoords.lat) : "11.7435"
  );
  const [lngInput, setLngInput] = useState(
    initialCoords ? String(initialCoords.lng) : "79.7862"
  );
  const [selectedLandmarkId, setSelectedLandmarkId] = useState(GROUND_CONTROL_LANDMARKS[0].id);
  const [locality, setLocality] = useState(
    initialMedia?.locality ?? GROUND_CONTROL_LANDMARKS[0].name
  );
  const [disasterType, setDisasterType] = useState<DisasterType>("Flood");
  const [severity, setSeverity] = useState<Severity>("High");
  const [georefSource, setGeorefSource] = useState<GeorefSource>("Manual Map Selection");
  const [confidence, setConfidence] = useState<LocationConfidence>("High");
  const [affectedEst, setAffectedEst] = useState("45");
  const [imageUrl, setImageUrl] = useState(
    initialMedia?.url ?? SAMPLE_MEDIA_ASSETS.coastalFlood
  );
  const [notes, setNotes] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (initialCoords) {
      setLatInput(initialCoords.lat.toFixed(5));
      setLngInput(initialCoords.lng.toFixed(5));
      setGeorefSource("Manual Map Selection");
    }
  }, [initialCoords]);

  useEffect(() => {
    if (initialMedia) {
      setImageUrl(initialMedia.url);
      setLocality(initialMedia.locality);
    }
  }, [initialMedia]);

  const parsedLat = Number(latInput);
  const parsedLng = Number(lngInput);
  const coordCheck = validateCuddaloreCoordinates(parsedLat, parsedLng);
  const selectedLandmark =
    GROUND_CONTROL_LANDMARKS.find((l) => l.id === selectedLandmarkId) ??
    GROUND_CONTROL_LANDMARKS[0];

  const handleApplyLandmark = (id: string) => {
    setSelectedLandmarkId(id);
    const lm = GROUND_CONTROL_LANDMARKS.find((l) => l.id === id);
    if (lm) {
      setLatInput(lm.lat.toFixed(5));
      setLngInput(lm.lng.toFixed(5));
      setLocality(lm.name);
      setGeorefSource("Verified Ground-Control Landmark");
      setConfidence("High");
    }
  };

  const handleSvgMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * 600;
    const relY = ((e.clientY - rect.top) / rect.height) * 380;
    const lng =
      CUDDALORE_BOUNDS.minLng +
      ((relX - 24) / 552) * (CUDDALORE_BOUNDS.maxLng - CUDDALORE_BOUNDS.minLng);
    const lat =
      CUDDALORE_BOUNDS.maxLat -
      ((relY - 24) / 332) * (CUDDALORE_BOUNDS.maxLat - CUDDALORE_BOUNDS.minLat);

    setLatInput(lat.toFixed(5));
    setLngInput(lng.toFixed(5));
    setGeorefSource("Manual Map Selection");
    setValidationError(null);
  };

  const projectPoint = (lat: number, lng: number) => {
    const x =
      ((lng - CUDDALORE_BOUNDS.minLng) / (CUDDALORE_BOUNDS.maxLng - CUDDALORE_BOUNDS.minLng)) *
        552 +
      24;
    const y =
      ((CUDDALORE_BOUNDS.maxLat - lat) / (CUDDALORE_BOUNDS.maxLat - CUDDALORE_BOUNDS.minLat)) *
        332 +
      24;
    return { x: Math.max(16, Math.min(584, x)), y: Math.max(16, Math.min(364, y)) };
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setValidationError(null);

    const check = validateImageUpload(file);
    if (!check.ok) {
      setValidationError(check.error ?? "Invalid image file.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedNotice(null);

    const cleanTitle = sanitizeTextInput(title, 140);
    const cleanLocality = sanitizeTextInput(locality, 140);
    const cleanNotes = sanitizeTextInput(notes, 400);

    if (!cleanTitle || !cleanLocality) {
      setValidationError("Please enter both an incident title and a locality description.");
      return;
    }
    if (!coordCheck.valid) {
      setValidationError(coordCheck.reason);
      return;
    }

    const boundedAffected = Math.min(500000, Math.max(0, Math.round(Number(affectedEst) || 0)));

    setValidationError(null);
    const inferredTaluk = inferNearestTaluk(parsedLat, parsedLng);
    const newId = `inc-${Date.now()}`;

    const newIncident: DisasterIncident = {
      id: newId,
      title: cleanTitle,
      taluk: inferredTaluk,
      locality: cleanLocality,
      lat: parsedLat,
      lng: parsedLng,
      disasterType,
      severity,
      affectedPeopleEstimate: boundedAffected,
      affectedAreaSqKm: severity === "Critical" ? 1.5 : severity === "High" ? 0.8 : 0.35,
      floodDepthMeters: disasterType === "Flood" || disasterType === "Coastal Inundation" ? 0.6 : null,
      roadAccessibility: severity === "Critical" ? "Blocked" : "Partially Blocked",
      buildingDamageLevel: severity === "Critical" ? "Moderate" : "Minor",
      infrastructureImpact: cleanNotes || "Manually georeferenced operator entry; ground check advised.",
      coastalInundationRisk: disasterType === "Coastal Inundation" || disasterType === "Storm Surge",
      georefSource,
      groundControlRef: selectedLandmark.referenceCode,
      locationConfidence: confidence,
      timestampIso: new Date().toISOString(),
      verificationStatus: "Unverified",
      imageUrl,
      visionAnalysisId: initialMedia?.visionId,
      recommendedAction: `Verify manually georeferenced incident in ${inferredTaluk} Taluk and review in Five-Agent Workflow.`,
      isDemoData: false,
      notes: cleanNotes,
    };

    onSaveIncident(newIncident);
    setTitle("");
    setNotes("");
    setSavedNotice(`Saved "${newIncident.title}" at ${parsedLat.toFixed(4)}°N, ${parsedLng.toFixed(4)}°E.`);
  };

  return (
    <div className="space-y-4">
      {/* Privacy & GPS-Free Guarantee Banner */}
      <section className="bg-[#0C1A2E] border border-cyan-400/25 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold">
            <Crosshair className="h-4 w-4" aria-hidden="true" />
            <span>GPS-Free Georeferencing Workflow (Zero Device Tracking)</span>
          </div>
          <h1 className="font-display text-xl font-bold text-white">
            Manual & Ground-Control Incident Georeferencing
          </h1>
          <p className="text-xs text-slate-200 max-w-3xl leading-relaxed">
            RESQ-AI never accesses browser geolocation, device GPS, or GPRS telemetry. Coordinates are strictly entered manually, clicked on the Cuddalore map, projected via pinhole camera ray math, or anchored to verified ground-control landmarks.
          </p>
        </div>
      </section>

      {/* Pinhole Camera Ray Projection & 10 m Accuracy Panel */}
      <GeorefPinholePanel
        anchorLat={coordCheck.valid ? parsedLat : 11.7435}
        anchorLng={coordCheck.valid ? parsedLng : 79.7862}
        onApplyProjectedCoords={(lat, lng) => {
          setLatInput(lat.toFixed(5));
          setLngInput(lng.toFixed(5));
          setGeorefSource("Drone Survey Reference");
          setConfidence("High");
        }}
      />

      <form onSubmit={handleSaveRecord} className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Interactive Map Picker & Image Preview */}
        <div className="xl:col-span-6 space-y-4">
          <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-white">
                1. Click Cuddalore Reference Map (Manual Selection)
              </h2>
              <span className="font-mono text-xs text-cyan-300 tabular-nums">
                {coordCheck.valid ? `${parsedLat.toFixed(4)}°N, ${parsedLng.toFixed(4)}°E` : "Invalid"}
              </span>
            </div>

            <svg
              viewBox="0 0 600 380"
              onClick={handleSvgMapClick}
              className="w-full h-72 rounded-lg bg-[#060E1B] border border-sky-400/20 cursor-crosshair"
              role="img"
              aria-label="Cuddalore reference coordinate picker map"
            >
              {[80, 160, 240, 320].map((y) => (
                <line key={y} x1="0" y1={y} x2="600" y2={y} stroke="rgba(56,189,248,0.1)" />
              ))}
              {[120, 240, 360, 480].map((x) => (
                <line key={x} x1={x} y1="0" x2={x} y2="380" stroke="rgba(56,189,248,0.1)" />
              ))}
              <path
                d="M 540 10 Q 520 140 500 260 T 490 370 L 600 370 L 600 10 Z"
                fill="rgba(14,116,144,0.2)"
                stroke="rgba(34,211,238,0.35)"
              />

              {CUDDALORE_HUBS.map((hub) => {
                const p = projectPoint(hub.lat, hub.lng);
                return (
                  <g key={hub.id}>
                    <circle cx={p.x} cy={p.y} r="3.5" fill="#94A3B8" />
                    <text x={p.x + 7} y={p.y + 3} fill="#CBD5E1" fontSize="10">
                      {hub.name}
                    </text>
                  </g>
                );
              })}

              {GROUND_CONTROL_LANDMARKS.map((lm) => {
                const p = projectPoint(lm.lat, lm.lng);
                return (
                  <rect
                    key={lm.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Apply Ground-Control Landmark ${lm.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleApplyLandmark(lm.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleApplyLandmark(lm.id);
                      }
                    }}
                    x={p.x - 4}
                    y={p.y - 4}
                    width="8"
                    height="8"
                    fill="#F59E0B"
                    opacity="0.85"
                    className="cursor-pointer"
                  />
                );
              })}

              {coordCheck.valid && (() => {
                const p = projectPoint(parsedLat, parsedLng);
                return (
                  <g>
                    <circle cx={p.x} cy={p.y} r="14" fill="rgba(6,182,212,0.22)" />
                    <circle cx={p.x} cy={p.y} r="6" fill="#06B6D4" stroke="#FFFFFF" strokeWidth="2" />
                  </g>
                );
              })()}
            </svg>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
              <span>Click the grid or press Enter on any amber GCL square to set coordinates manually.</span>
              <span className={coordCheck.withinDistrict ? "text-emerald-300" : "text-orange-300"}>
                {coordCheck.reason}
              </span>
            </div>
          </div>

          <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-white">
                2. Associated Disaster Media Preview
              </h2>
              <label
                htmlFor="georef-img-upload"
                className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10223B] border border-sky-400/25 text-xs text-cyan-200 cursor-pointer hover:bg-[#163052]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Upload Photo
                <input
                  id="georef-img-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="aspect-video rounded-lg overflow-hidden border border-sky-400/15 bg-[#07111F]">
              <img
                src={imageUrl}
                alt={`Georeferenced disaster evidence preview for ${locality}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["Coastal Flood", SAMPLE_MEDIA_ASSETS.coastalFlood],
                  ["Road Washout", SAMPLE_MEDIA_ASSETS.roadDamage],
                  ["Harbour Damage", SAMPLE_MEDIA_ASSETS.buildingDamage],
                  ["Waterlogging", SAMPLE_MEDIA_ASSETS.urbanWaterlogging],
                ] as const
              ).map(([label, url]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setImageUrl(url)}
                  className={`touch-target px-2.5 py-1 rounded text-[11px] border ${
                    imageUrl === url
                      ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                      : "bg-[#07111F] border-slate-600 text-slate-200"
                  }`}
                >
                  Sample: {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Metadata & Coordinate Entry Form */}
        <div className="xl:col-span-6 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">
            3. Ground-Control Reference & Incident Metadata
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="georef-landmark" className="block text-slate-200 font-medium mb-1">
                Verified Ground-Control Landmark Preset
              </label>
              <select
                id="georef-landmark"
                value={selectedLandmarkId}
                onChange={(e) => handleApplyLandmark(e.target.value)}
                className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              >
                {GROUND_CONTROL_LANDMARKS.map((lm) => (
                  <option key={lm.id} value={lm.id}>
                    [{lm.referenceCode}] {lm.name} ({lm.taluk})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="georef-lat" className="block text-slate-200 font-medium mb-1">
                  Manual Latitude (° N)
                </label>
                <input
                  id="georef-lat"
                  type="number"
                  step="any"
                  min={-90}
                  max={90}
                  value={latInput}
                  onChange={(e) => {
                    setLatInput(e.target.value);
                    setGeorefSource("Manual Coordinate Entry");
                  }}
                  className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="georef-lng" className="block text-slate-200 font-medium mb-1">
                  Manual Longitude (° E)
                </label>
                <input
                  id="georef-lng"
                  type="number"
                  step="any"
                  min={-180}
                  max={180}
                  value={lngInput}
                  onChange={(e) => {
                    setLngInput(e.target.value);
                    setGeorefSource("Manual Coordinate Entry");
                  }}
                  className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="georef-title" className="block text-slate-200 font-medium mb-1">
                Incident Title *
              </label>
              <input
                id="georef-title"
                type="text"
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Silver Beach Approach Embankment Waterlogging"
                className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100 placeholder:text-slate-400"
              />
            </div>

            <div>
              <label htmlFor="georef-locality" className="block text-slate-200 font-medium mb-1">
                Locality / Landmark Description *
              </label>
              <input
                id="georef-locality"
                type="text"
                maxLength={140}
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="georef-type" className="block text-slate-200 font-medium mb-1">
                  Disaster Type
                </label>
                <select
                  id="georef-type"
                  value={disasterType}
                  onChange={(e) => setDisasterType(e.target.value as DisasterType)}
                  className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
                >
                  <option value="Flood">Flood</option>
                  <option value="Coastal Inundation">Coastal Inundation</option>
                  <option value="Cyclone">Cyclone</option>
                  <option value="Heavy Rainfall">Heavy Rainfall</option>
                  <option value="Storm Surge">Storm Surge</option>
                  <option value="Waterlogging">Waterlogging</option>
                  <option value="Infrastructure Damage">Infrastructure Damage</option>
                </select>
              </div>

              <div>
                <label htmlFor="georef-severity" className="block text-slate-200 font-medium mb-1">
                  Severity
                </label>
                <select
                  id="georef-severity"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as Severity)}
                  className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Moderate">Moderate</option>
                  <option value="Low">Low</option>
                  <option value="Unknown">Unknown</option>
                </select>
              </div>

              <div>
                <label htmlFor="georef-affected" className="block text-slate-200 font-medium mb-1">
                  Est. People Affected
                </label>
                <input
                  id="georef-affected"
                  type="number"
                  min={0}
                  max={500000}
                  value={affectedEst}
                  onChange={(e) => setAffectedEst(e.target.value)}
                  className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono tabular-nums text-slate-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="georef-source" className="block text-slate-200 font-medium mb-1">
                  Georeferencing Source
                </label>
                <select
                  id="georef-source"
                  value={georefSource}
                  onChange={(e) => setGeorefSource(e.target.value as GeorefSource)}
                  className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
                >
                  <option value="Manual Map Selection">Manual Map Selection</option>
                  <option value="Manual Coordinate Entry">Manual Coordinate Entry</option>
                  <option value="Verified Ground-Control Landmark">Verified Ground-Control Landmark</option>
                  <option value="Drone Survey Reference">Drone Survey Reference</option>
                  <option value="Field Volunteer Report">Field Volunteer Report</option>
                </select>
              </div>

              <div>
                <label htmlFor="georef-confidence" className="block text-slate-200 font-medium mb-1">
                  Location Confidence
                </label>
                <select
                  id="georef-confidence"
                  value={confidence}
                  onChange={(e) => setConfidence(e.target.value as LocationConfidence)}
                  className="touch-target w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
                >
                  <option value="High">High (Landmark / Survey Verified)</option>
                  <option value="Medium">Medium (Approximate Road Segment)</option>
                  <option value="Low">Low (Rough Verbal Description)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="georef-notes" className="block text-slate-200 font-medium mb-1">
                Field Notes / Access Constraints
              </label>
              <textarea
                id="georef-notes"
                rows={2}
                maxLength={400}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe visible landmarks, road clearance, or electrical hazards..."
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100 placeholder:text-slate-400"
              />
            </div>
          </div>

          {validationError && (
            <div
              role="alert"
              aria-live="assertive"
              className="flex items-center gap-2 text-xs text-red-200 bg-red-500/10 border border-red-500/35 rounded-lg p-3"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center justify-between gap-2 text-xs text-emerald-200 bg-emerald-500/10 border border-emerald-500/35 rounded-lg p-3"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{savedNotice}</span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-sky-400/15">
            <button
              type="submit"
              className="touch-target inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Save & Validate Georeferenced Incident
            </button>

            <button
              type="button"
              onClick={() => onNavigateToMap("")}
              className="touch-target px-3.5 py-2.5 rounded-lg bg-[#10223B] hover:bg-[#163052] border border-sky-400/25 text-xs font-medium text-slate-100"
            >
              View All on Cuddalore Map
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
