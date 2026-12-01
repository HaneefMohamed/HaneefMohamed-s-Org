import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  CloudRain,
  Crosshair,
  FileCheck2,
  MapPin,
  Navigation,
  ShieldCheck,
  Upload,
  Waves,
  Wind,
} from "lucide-react";
import { useState } from "react";
import {
  CUDDALORE_BOUNDS,
  CUDDALORE_HUBS,
  GROUND_CONTROL_LANDMARKS,
  SAMPLE_MEDIA_ASSETS,
  SEED_INFRASTRUCTURE,
} from "../data/cuddaloreSeed";
import {
  AgentWorkflowRun,
  DisasterIncident,
  DisasterType,
  Language,
  ModuleId,
  RescueMission,
  RescueResource,
  SavedAssessment,
  Severity,
  VisionAnalysisRecord,
} from "../types/resq";
import { formatInr, t } from "../utils/localization";
import {
  executeFiveAgentWorkflow,
  inferNearestTaluk,
  runDeterministicVisionAnalysis,
  validateCuddaloreCoordinates,
} from "../utils/resqEngine";
import { sanitizeTextInput, validateImageUpload } from "../utils/security";
import { SeverityIndicator } from "./SeverityIndicator";

interface GuidedAssessmentViewProps {
  lang: Language;
  resources: RescueResource[];
  onCompleteSave: (payload: {
    incident: DisasterIncident;
    vision: VisionAnalysisRecord;
    agentRun: AgentWorkflowRun;
    savedAssessment: SavedAssessment;
    mission?: RescueMission;
  }) => void;
  onNavigateModule: (module: ModuleId) => void;
}

const DISASTER_CHOICES: { type: DisasterType; hint: string; icon: typeof Waves }[] = [
  { type: "Flood", hint: "River overflow or basin inundation", icon: Waves },
  { type: "Coastal Inundation", hint: "Shoreline & fishing hamlet flooding", icon: Waves },
  { type: "Cyclone", hint: "High-wind structural or harbour damage", icon: Wind },
  { type: "Heavy Rainfall", hint: "Intense monsoon downpour & runoff", icon: CloudRain },
  { type: "Storm Surge", hint: "Bay of Bengal tidal surge", icon: Waves },
  { type: "Waterlogging", hint: "Urban street & market drainage backup", icon: CloudRain },
  { type: "Infrastructure Damage", hint: "Blocked highways, poles, or bridges", icon: MapPin },
];

const STEPS = [
  "1. Disaster Type",
  "2. Upload Media",
  "3. Cuddalore Map",
  "4. Run Assessment",
  "5. Five AI Agents",
  "6. Rescue Plan",
  "7. Approve Mission",
];

export function GuidedAssessmentView({
  lang,
  resources,
  onCompleteSave,
  onNavigateModule,
}: GuidedAssessmentViewProps) {
  const [step, setStep] = useState(1);

  // Step 1
  const [disasterType, setDisasterType] = useState<DisasterType>("Coastal Inundation");
  // Step 2
  const [mediaName, setMediaName] = useState("devanampattinam_coastal_survey.jpg");
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [mediaUrl, setMediaUrl] = useState<string>(SAMPLE_MEDIA_ASSETS.coastalFlood);
  const [notes, setNotes] = useState("");
  // Step 3
  const [latInput, setLatInput] = useState("11.7435");
  const [lngInput, setLngInput] = useState("79.7862");
  const [locality, setLocality] = useState("Devanampattinam Coastal Sector");
  const [landmarkCode, setLandmarkCode] = useState(GROUND_CONTROL_LANDMARKS[0].referenceCode);
  // Step 4-6 outputs
  const [visionRecord, setVisionRecord] = useState<VisionAnalysisRecord | null>(null);
  const [severity, setSeverity] = useState<Severity>("Critical");
  const [affectedEst, setAffectedEst] = useState(120);
  const [draftIncident, setDraftIncident] = useState<DisasterIncident | null>(null);
  const [agentRun, setAgentRun] = useState<AgentWorkflowRun | null>(null);
  const [finished, setFinished] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const parsedLat = Number(latInput);
  const parsedLng = Number(lngInput);
  const coordCheck = validateCuddaloreCoordinates(parsedLat, parsedLng);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateImageUpload(file);
    if (!check.ok) {
      setUploadError(check.error ?? "Invalid image file.");
      e.target.value = "";
      return;
    }
    setUploadError(null);
    setMediaName(file.name);
    setMediaType("image");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setMediaUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSvgMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * 600;
    const relY = ((e.clientY - rect.top) / rect.height) * 340;
    const lng =
      CUDDALORE_BOUNDS.minLng +
      ((relX - 24) / 552) * (CUDDALORE_BOUNDS.maxLng - CUDDALORE_BOUNDS.minLng);
    const lat =
      CUDDALORE_BOUNDS.maxLat -
      ((relY - 24) / 292) * (CUDDALORE_BOUNDS.maxLat - CUDDALORE_BOUNDS.minLat);
    setLatInput(lat.toFixed(5));
    setLngInput(lng.toFixed(5));
  };

  const projectPoint = (lat: number, lng: number) => {
    const x =
      ((lng - CUDDALORE_BOUNDS.minLng) / (CUDDALORE_BOUNDS.maxLng - CUDDALORE_BOUNDS.minLng)) *
        552 +
      24;
    const y =
      ((CUDDALORE_BOUNDS.maxLat - lat) / (CUDDALORE_BOUNDS.maxLat - CUDDALORE_BOUNDS.minLat)) *
        292 +
      24;
    return { x: Math.max(16, Math.min(584, x)), y: Math.max(16, Math.min(324, y)) };
  };

  const handleSvgMapKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    const delta = 0.015;
    let nextLat = Number.isFinite(parsedLat) ? parsedLat : 11.7435;
    let nextLng = Number.isFinite(parsedLng) ? parsedLng : 79.7862;
    if (e.key === "ArrowUp") nextLat += delta;
    else if (e.key === "ArrowDown") nextLat -= delta;
    else if (e.key === "ArrowRight") nextLng += delta;
    else if (e.key === "ArrowLeft") nextLng -= delta;
    else return;
    e.preventDefault();
    nextLat = Math.max(CUDDALORE_BOUNDS.minLat, Math.min(CUDDALORE_BOUNDS.maxLat, nextLat));
    nextLng = Math.max(CUDDALORE_BOUNDS.minLng, Math.min(CUDDALORE_BOUNDS.maxLng, nextLng));
    setLatInput(nextLat.toFixed(5));
    setLngInput(nextLng.toFixed(5));
  };

  const handleRunStep4Assessment = () => {
    const safeLocality = sanitizeTextInput(locality, 120) || "Cuddalore Sector";
    const safeNotes = sanitizeTextInput(notes, 300);
    const boundedAffected = Math.min(50000, Math.max(0, Math.round(affectedEst)));
    const taluk = inferNearestTaluk(parsedLat, parsedLng);
    const vis = runDeterministicVisionAnalysis(
      `${disasterType}_${mediaName}`,
      mediaType,
      mediaUrl,
      `${safeLocality}, ${taluk}`,
      safeNotes
    );
    vis.disasterType = disasterType;
    setVisionRecord(vis);
    setSeverity(vis.severity);

    const nowIso = new Date().toISOString();
    const inc: DisasterIncident = {
      id: `inc-${Date.now()}`,
      title: `${disasterType} — ${safeLocality}`,
      taluk,
      locality: safeLocality,
      lat: parsedLat,
      lng: parsedLng,
      disasterType,
      severity: vis.severity,
      affectedPeopleEstimate: boundedAffected,
      affectedAreaSqKm: vis.severity === "Critical" ? 1.6 : 0.75,
      floodDepthMeters: disasterType.includes("Flood") || disasterType.includes("Coastal") ? 0.8 : null,
      roadAccessibility: vis.severity === "Critical" ? "Submerged" : "Partially Blocked",
      buildingDamageLevel: disasterType === "Cyclone" ? "Severe" : "Moderate",
      infrastructureImpact: safeNotes || vis.observations[1] || "Assessed via guided workflow.",
      coastalInundationRisk: disasterType === "Coastal Inundation" || disasterType === "Storm Surge",
      georefSource: "Manual Map Selection",
      groundControlRef: landmarkCode,
      locationConfidence: "High",
      timestampIso: nowIso,
      verificationStatus: "Under Review",
      imageUrl: mediaUrl,
      visionAnalysisId: vis.id,
      recommendedAction: vis.recommendedResponse,
      isDemoData: false,
      notes: safeNotes,
      timeline: [
        {
          id: `tl-${Date.now()}-1`,
          timestampIso: nowIso,
          actor: "Duty Officer (Guided Quick-Start)",
          action: "Incident Created & Georeferenced (GPS-Free)",
          detail: `Selected ${locality} (${parsedLat.toFixed(4)}°N, ${parsedLng.toFixed(4)}°E) manually.`,
        },
        {
          id: `tl-${Date.now()}-2`,
          timestampIso: nowIso,
          actor: "Vision Assessment Engine",
          action: "Media Inspection Completed",
          detail: `${vis.detections.length} detections flagged (${vis.analysisMode}).`,
        },
      ],
    };

    const run = executeFiveAgentWorkflow(inc, SEED_INFRASTRUCTURE, resources, vis);
    setDraftIncident(inc);
    setAgentRun(run);
    setStep(5);
  };

  const handleFinalApprove = (createMission: boolean) => {
    if (!draftIncident || !visionRecord || !agentRun) return;
    const nowIso = new Date().toISOString();

    const finalIncident: DisasterIncident = {
      ...draftIncident,
      severity,
      affectedPeopleEstimate: affectedEst,
      verificationStatus: createMission ? "Approved" : "Under Review",
      verifiedBy: createMission ? "Duty Officer (Guided Approval)" : undefined,
      timeline: [
        ...(draftIncident.timeline ?? []),
        {
          id: `tl-${Date.now()}-3`,
          timestampIso: nowIso,
          actor: "Five-Agent System",
          action: createMission ? "Response Plan Approved" : "Assessment Saved",
          detail: createMission
            ? "Human approval granted; draft rescue mission created."
            : "Saved to Saved Assessments for later review.",
        },
      ],
    };

    const finalRun: AgentWorkflowRun = {
      ...agentRun,
      humanApprovalStatus: createMission ? "Approved & Converted to Mission" : "Awaiting Human Approval",
    };

    const savedAssessment: SavedAssessment = {
      id: `sav-${Date.now()}`,
      title: `${finalIncident.taluk} Guided Assessment — ${finalIncident.locality}`,
      incidentId: finalIncident.id,
      locality: finalIncident.locality,
      taluk: finalIncident.taluk,
      disasterType: finalIncident.disasterType,
      severity: finalIncident.severity,
      lat: finalIncident.lat,
      lng: finalIncident.lng,
      savedAtIso: nowIso,
      summary: finalRun.combinedRecommendation,
      visionRecordId: visionRecord.id,
      agentRun: finalRun,
      isDemoData: false,
    };

    const mission: RescueMission | undefined = createMission
      ? {
          ...finalRun.suggestedMission,
          id: `mis-${Date.now()}`,
          code: `CUD-OP-${String(Math.floor(10 + Math.random() * 89))}`,
          stage: "Approved",
          humanApproved: true,
          approvedBy: "Duty Officer (Guided Quick-Start)",
          createdAtIso: nowIso,
        }
      : undefined;

    onCompleteSave({
      incident: finalIncident,
      vision: visionRecord,
      agentRun: finalRun,
      savedAssessment,
      mission,
    });
    setFinished(true);
  };

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      {/* Header & Progress Stepper */}
      <div className="bg-[#0C1A2E] border border-cyan-400/25 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-cyan-300">
              Guided 7-Step Quick-Start · GPS-Free · Cuddalore District
            </p>
            <h1 className="font-display text-xl font-bold text-white mt-0.5">
              Start New Disaster Assessment
            </h1>
          </div>
          <span className="font-mono text-xs text-cyan-200 tabular-nums">
            Step {step} of 7 ({Math.round((step / 7) * 100)}%)
          </span>
        </div>

        {/* Step Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5" role="group" aria-label="Assessment workflow progress">
          {STEPS.map((label, idx) => {
            const num = idx + 1;
            const active = step === num;
            const done = step > num || finished;
            return (
              <button
                key={label}
                type="button"
                aria-current={active ? "step" : undefined}
                disabled={num > step && !finished}
                onClick={() => num <= step && setStep(num)}
                className={`touch-target px-2 py-2 rounded-lg text-[11px] font-medium border text-left transition-colors ${
                  active
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-100"
                    : done
                    ? "bg-emerald-500/10 border-emerald-400/35 text-emerald-200"
                    : "bg-[#07111F] border-slate-800 text-slate-400"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Finished Confirmation */}
      {finished ? (
        <div className="bg-[#0C1A2E] border border-emerald-400/35 rounded-xl p-6 space-y-4 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-400 mx-auto" />
          <h2 className="font-display text-xl font-bold text-white">
            Assessment Saved & Ready in Command Centre
          </h2>
          <p className="text-xs text-slate-300 max-w-xl mx-auto leading-relaxed">
            Your GPS-free incident record, visual assessment, five-agent explanation, and mission decision have been saved locally and persist across page reloads.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigateModule("saved")}
              className="px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
            >
              View Saved Assessments
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule("missions")}
              className="px-4 py-2.5 rounded-lg bg-[#10223B] border border-sky-400/25 text-slate-100 font-medium text-xs"
            >
              Open Rescue Missions
            </button>
            <button
              type="button"
              onClick={() => onNavigateModule("map")}
              className="px-4 py-2.5 rounded-lg bg-[#10223B] border border-sky-400/25 text-slate-100 font-medium text-xs"
            >
              Inspect on Cuddalore Map
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-5 space-y-5">
          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Step 1: Select the Disaster Type
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Choose the primary hazard affecting the Cuddalore locality.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {DISASTER_CHOICES.map(({ type, hint, icon: Icon }) => {
                  const active = disasterType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setDisasterType(type)}
                      className={`p-3.5 rounded-xl border text-left transition-colors flex items-start gap-3 ${
                        active
                          ? "bg-cyan-500/15 border-cyan-400 text-white"
                          : "bg-[#07111F] border-sky-400/15 text-slate-200 hover:border-cyan-400/40"
                      }`}
                    >
                      <Icon className={`h-5 w-5 shrink-0 mt-0.5 ${active ? "text-cyan-300" : "text-slate-400"}`} />
                      <div>
                        <p className="text-sm font-semibold">{type}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{hint}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Step 2: Upload a Disaster Photograph or Video (or Pick a Demo Sample)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Provide visual evidence from field teams, drones, or citizens.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-3 text-xs">
                  <label
                    htmlFor="guided-media-upload"
                    className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border border-dashed border-cyan-400/40 bg-[#07111F] hover:bg-[#0D1E36] cursor-pointer text-center"
                  >
                    <Upload className="h-6 w-6 text-cyan-300" aria-hidden="true" />
                    <span className="font-medium text-cyan-200">
                      Click to upload disaster image (JPG, PNG, WebP, GIF · max 8 MB)
                    </span>
                    <span className="text-slate-300">Current: {mediaName}</span>
                    <input
                      id="guided-media-upload"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                  {uploadError && (
                    <p role="alert" className="text-xs text-red-300 font-medium">
                      {uploadError}
                    </p>
                  )}

                  <div className="space-y-1.5">
                    <p className="font-medium text-slate-300">Or select an illustrative Cuddalore sample:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          ["Coastal Flood", SAMPLE_MEDIA_ASSETS.coastalFlood, "coastal_flood.jpg"],
                          ["Panruti Road Block", SAMPLE_MEDIA_ASSETS.roadDamage, "panruti_road.jpg"],
                          ["Harbour Roof Damage", SAMPLE_MEDIA_ASSETS.buildingDamage, "harbour_roof.jpg"],
                          ["Urban Waterlogging", SAMPLE_MEDIA_ASSETS.urbanWaterlogging, "market_waterlogging.jpg"],
                        ] as const
                      ).map(([lbl, url, fname]) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => {
                            setMediaUrl(url);
                            setMediaName(fname);
                            setMediaType("image");
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs ${
                            mediaUrl === url
                              ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                              : "bg-[#07111F] border-slate-700 text-slate-300"
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="guided-notes" className="block font-medium text-slate-300 mb-1">
                      Field Notes (Optional)
                    </label>
                    <input
                      id="guided-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g., water near knee height, elderly families upstairs"
                      className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
                    />
                  </div>
                </div>

                <div className="aspect-video rounded-xl overflow-hidden border border-sky-400/20 bg-[#07111F]">
                  {mediaType === "video" ? (
                    <video src={mediaUrl} controls className="w-full h-full object-contain" />
                  ) : (
                    <img
                      src={mediaUrl}
                      alt="Selected disaster evidence"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Step 3: Select Location Manually on Cuddalore Map (GPS-Free)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click directly on the Cuddalore map below or choose a verified landmark. No browser geolocation or GPS is ever used.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 space-y-1.5">
                  <svg
                    viewBox="0 0 600 340"
                    tabIndex={0}
                    onClick={handleSvgMapClick}
                    onKeyDown={handleSvgMapKeyDown}
                    className="w-full h-64 rounded-xl bg-[#060E1B] border border-sky-400/20 cursor-crosshair focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                    role="img"
                    aria-label="Cuddalore District manual location picker. Click or use arrow keys to adjust pin."
                  >
                    <path
                      d="M 540 10 Q 520 120 500 230 T 490 330 L 600 330 L 600 10 Z"
                      fill="rgba(14,116,144,0.2)"
                      stroke="rgba(34,211,238,0.35)"
                    />
                    {CUDDALORE_HUBS.map((hub) => {
                      const p = projectPoint(hub.lat, hub.lng);
                      return (
                        <g key={hub.id}>
                          <circle cx={p.x} cy={p.y} r="3.5" fill="#64748B" />
                          <text x={p.x + 7} y={p.y + 3} fill="#CBD5E1" fontSize="10">
                            {hub.name}
                          </text>
                        </g>
                      );
                    })}
                    {coordCheck.valid && (() => {
                      const p = projectPoint(parsedLat, parsedLng);
                      return (
                        <g>
                          <circle cx={p.x} cy={p.y} r="14" fill="rgba(6,182,212,0.22)" />
                          <circle cx={p.x} cy={p.y} r="6" fill="#06B6D4" stroke="#FFF" strokeWidth="2" />
                        </g>
                      );
                    })()}
                  </svg>
                  <p className="text-[11px] text-slate-300">
                    Tip: Focus the map and use Arrow keys to nudge the pin without a mouse.
                  </p>
                </div>

                <div className="lg:col-span-5 space-y-3 text-xs">
                  <div>
                    <label htmlFor="guided-landmark" className="block text-slate-300 font-medium mb-1">
                      Quick Ground-Control Landmark
                    </label>
                    <select
                      id="guided-landmark"
                      value={landmarkCode}
                      onChange={(e) => {
                        const lm = GROUND_CONTROL_LANDMARKS.find((l) => l.referenceCode === e.target.value);
                        if (lm) {
                          setLandmarkCode(lm.referenceCode);
                          setLatInput(lm.lat.toFixed(5));
                          setLngInput(lm.lng.toFixed(5));
                          setLocality(lm.name);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
                    >
                      {GROUND_CONTROL_LANDMARKS.map((lm) => (
                        <option key={lm.id} value={lm.referenceCode}>
                          {lm.name} ({lm.taluk})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="guided-locality" className="block text-slate-300 font-medium mb-1">
                      Locality Name
                    </label>
                    <input
                      id="guided-locality"
                      type="text"
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="guided-lat" className="block text-slate-300 mb-1">
                        Latitude (°N)
                      </label>
                      <input
                        id="guided-lat"
                        type="text"
                        value={latInput}
                        onChange={(e) => setLatInput(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono text-slate-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="guided-lng" className="block text-slate-300 mb-1">
                        Longitude (°E)
                      </label>
                      <input
                        id="guided-lng"
                        type="text"
                        value={lngInput}
                        onChange={(e) => setLngInput(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono text-slate-100"
                      />
                    </div>
                  </div>
                  <p className={coordCheck.withinDistrict ? "text-emerald-400" : "text-orange-400"}>
                    {coordCheck.reason}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Step 4: Run Disaster Assessment
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Confirm estimated exposure and click Run Assessment to generate visual detections and five-agent recommendations.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
                  <p className="text-slate-400">Disaster Type</p>
                  <p className="text-white font-semibold mt-1">{disasterType}</p>
                </div>
                <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
                  <p className="text-slate-400">GPS-Free Location</p>
                  <p className="text-cyan-200 font-medium mt-1">
                    {locality} ({parsedLat.toFixed(4)}°N, {parsedLng.toFixed(4)}°E)
                  </p>
                </div>
                <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
                  <label htmlFor="guided-affected" className="block text-slate-400">
                    Est. Potentially Affected Residents
                  </label>
                  <input
                    id="guided-affected"
                    type="number"
                    min={0}
                    value={affectedEst}
                    onChange={(e) => setAffectedEst(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full px-2.5 py-1.5 rounded bg-[#0C1A2E] border border-sky-400/20 font-mono text-white"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={!coordCheck.valid}
                onClick={handleRunStep4Assessment}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs"
              >
                <Bot className="h-4 w-4" />
                Run Disaster Assessment & Five-Agent AI
              </button>
            </div>
          )}

          {/* STEP 5 */}
          {step === 5 && agentRun && visionRecord && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">
                    Step 5: Review the Five AI Agents' Recommendations
                  </h2>
                  <p className="text-xs text-slate-400">
                    Mode: {agentRun.mode} (transparent rule-based demonstration logic)
                  </p>
                </div>
                <SeverityIndicator severity={severity} lang={lang} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                {agentRun.steps.map((s) => (
                  <div
                    key={s.agentNumber}
                    className="bg-[#07111F] border border-sky-400/20 rounded-xl p-3 space-y-2"
                  >
                    <p className="font-mono text-[11px] text-cyan-300 font-semibold">
                      AGENT 0{s.agentNumber} · {s.confidence}%
                    </p>
                    <p className="font-semibold text-white">{s.agentName}</p>
                    <p className="text-slate-400 text-[11px]">{s.purpose}</p>
                    <p className="text-slate-200 leading-relaxed">{s.outputSummary}</p>
                    <p className="text-cyan-200 font-medium pt-1 border-t border-sky-400/10">
                      Rec: {s.recommendation}
                    </p>
                  </div>
                ))}
              </div>

              <div className="bg-[#07111F] border border-cyan-400/25 rounded-xl p-3.5 text-xs space-y-1.5">
                <p className="font-semibold text-cyan-300">AI Explanation Panel (Why this priority & sizing?)</p>
                {agentRun.explanationSummary.map((line, i) => (
                  <p key={i} className="text-slate-200 leading-relaxed">
                    • {line}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* STEP 6 */}
          {step === 6 && agentRun && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Step 6: Generated Rescue Response Plan
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Review proposed teams, equipment, route, and operational risks before Step 7 approval.
                </p>
              </div>

              <div className="bg-[#07111F] border border-cyan-400/30 rounded-xl p-4 space-y-2 text-xs">
                <p className="font-semibold text-cyan-300">{t("aiResponseRecommendation", lang)}</p>
                <p className="text-sm text-white leading-relaxed">{agentRun.combinedRecommendation}</p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
                  <p className="text-slate-400">Rescue Teams</p>
                  <p className="font-mono text-lg font-bold text-white mt-0.5">
                    {agentRun.suggestedMission.requiredTeams}
                  </p>
                </div>
                <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
                  <p className="text-slate-400">Rescue Boats</p>
                  <p className="font-mono text-lg font-bold text-white mt-0.5">
                    {agentRun.suggestedMission.requiredBoats}
                  </p>
                </div>
                <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
                  <p className="text-slate-400">Ambulances</p>
                  <p className="font-mono text-lg font-bold text-white mt-0.5">
                    {agentRun.suggestedMission.requiredAmbulances}
                  </p>
                </div>
                <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3">
                  <p className="text-slate-400">Est. Budget</p>
                  <p className="font-mono text-lg font-bold text-cyan-300 mt-0.5">
                    {formatInr(agentRun.suggestedMission.estimatedCostInr)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* STEP 7 */}
          {step === 7 && agentRun && draftIncident && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Step 7: Review & Approve Proposed Mission
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Human authorization is mandatory. Choose whether to save the assessment for review or approve and create a Rescue Mission now.
                </p>
              </div>

              <div className="bg-[#07111F] border border-sky-400/15 rounded-xl p-4 space-y-2 text-xs">
                <p className="text-white font-semibold text-sm">{agentRun.suggestedMission.title}</p>
                <p className="text-slate-300">
                  Route: {agentRun.recommendedRoute}
                </p>
                <p className="text-slate-400">
                  Note: Demonstration planning only — does not dispatch real emergency services.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleFinalApprove(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Approve & Create Rescue Mission
                </button>

                <button
                  type="button"
                  onClick={() => handleFinalApprove(false)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#10223B] hover:bg-[#173255] border border-sky-400/25 text-slate-100 font-semibold text-xs"
                >
                  <FileCheck2 className="h-4 w-4 text-cyan-400" />
                  Save Assessment Only (No Mission Yet)
                </button>
              </div>
            </div>
          )}

          {/* Footer Stepper Buttons */}
          <div className="flex items-center justify-between pt-3 border-t border-sky-400/15">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-200 disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>

            {step !== 4 && step < 7 && (
              <button
                type="button"
                disabled={(step === 3 && !coordCheck.valid) || (step === 5 && !agentRun)}
                onClick={() => setStep((s) => Math.min(7, s + 1))}
                className="touch-target inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold text-xs"
              >
                Continue
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
