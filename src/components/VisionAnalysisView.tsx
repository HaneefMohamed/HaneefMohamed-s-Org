import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Film,
  Image as ImageIcon,
  ScanEye,
  Upload,
} from "lucide-react";
import { useState } from "react";
import { CUDDALORE_HUBS } from "../data/cuddaloreSeed";
import {
  DetectionCategory,
  Language,
  ModuleId,
  Severity,
  VisionAnalysisRecord,
} from "../types/resq";
import { formatIstDateTime, tDisaster } from "../utils/localization";
import { runDeterministicVisionAnalysis } from "../utils/resqEngine";
import { SeverityIndicator } from "./SeverityIndicator";

interface VisionAnalysisViewProps {
  lang: Language;
  analyses: VisionAnalysisRecord[];
  aiConfigured: boolean;
  isOffline: boolean;
  onAddAnalysis: (record: VisionAnalysisRecord) => void;
  onSendToGeoref: (mediaUrl: string, localityHint: string, visionId: string) => void;
  onNavigateModule: (module: ModuleId) => void;
}

const CATEGORY_LABELS: Record<DetectionCategory, string> = {
  human_presence: "Human Presence",
  vehicle: "Vehicles",
  building: "Buildings",
  damaged_building: "Damaged Buildings",
  flooded_area: "Flooded Areas",
  waterlogging: "Waterlogging",
  blocked_road: "Blocked Roads",
  debris: "Debris",
  infrastructure_damage: "Infrastructure Damage",
  rescue_access_point: "Rescue Access Points",
};

export function VisionAnalysisView({
  lang,
  analyses,
  aiConfigured,
  isOffline,
  onAddAnalysis,
  onSendToGeoref,
}: VisionAnalysisViewProps) {
  const [selectedId, setSelectedId] = useState<string>(analyses[0]?.id ?? "");
  const [categoryFilter, setCategoryFilter] = useState<DetectionCategory | "All">("All");
  const [severityFilter, setSeverityFilter] = useState<Severity | "All">("All");
  const [localityHint, setLocalityHint] = useState("Cuddalore");
  const [operatorNotes, setOperatorNotes] = useState("");
  const [pendingMedia, setPendingMedia] = useState<{
    name: string;
    type: "image" | "video";
    url: string;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showOverlays, setShowOverlays] = useState(true);

  const filteredList = analyses.filter((rec) => {
    if (severityFilter !== "All" && rec.severity !== severityFilter) return false;
    if (categoryFilter !== "All" && !rec.detections.some((d) => d.category === categoryFilter)) {
      return false;
    }
    return true;
  });

  const activeRecord =
    filteredList.find((r) => r.id === selectedId) ?? filteredList[0] ?? analyses[0] ?? null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const isVideo = file.type.startsWith("video/");
    if (isVideo) {
      const objectUrl = URL.createObjectURL(file);
      setPendingMedia({ name: file.name, type: "video", url: objectUrl });
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setPendingMedia({ name: file.name, type: "image", url: reader.result });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAnalyzePending = async () => {
    if (!pendingMedia) return;
    setAnalyzing(true);
    setErrorMsg(null);

    try {
      // Try server-side Gemini 4 Hydrogen if configured & online & image data URL
      if (aiConfigured && !isOffline && pendingMedia.type === "image" && pendingMedia.url.startsWith("data:")) {
        const mimeMatch = pendingMedia.url.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
        const mimeType = mimeMatch?.[1] ?? "image/jpeg";
        const resp = await fetch("/api/ai/analyze-media", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: pendingMedia.url,
            mimeType,
            localityHint,
            notes: operatorNotes,
          }),
        });
        const data = await resp.json();
        if (resp.ok && data.mode === "gemini_vision" && data.analysis) {
          const a = data.analysis;
          const newRec: VisionAnalysisRecord = {
            id: `vis-${Date.now()}`,
            mediaName: pendingMedia.name,
            mediaType: "image",
            mediaUrl: pendingMedia.url,
            capturedAtIst: new Date().toISOString(),
            locality: localityHint,
            analysisMode: "AI-ASSISTED (GEMINI)",
            disasterType: a.disasterType || "Flood",
            severity: a.severity || "High",
            confidence: Math.round(a.confidence ?? 85),
            potentiallyAffectedRange: a.potentiallyAffectedPeopleRange || "Ground verification needed",
            floodDepthIndicator: a.floodDepthIndicator || "Not measured",
            detections: Array.isArray(a.detections)
              ? a.detections.map((d: any, idx: number) => ({
                  id: `gd-${Date.now()}-${idx}`,
                  category: d.category || "flooded_area",
                  label: d.label || "Detected feature",
                  confidence: Math.round(d.confidence ?? 80),
                  x: d.box?.x ?? 15,
                  y: d.box?.y ?? 20,
                  w: d.box?.w ?? 35,
                  h: d.box?.h ?? 30,
                }))
              : [],
            observations: Array.isArray(a.observations) ? a.observations : [],
            recommendedResponse: a.recommendedResponse || "Review and verify on ground.",
          };
          onAddAnalysis(newRec);
          setSelectedId(newRec.id);
          setPendingMedia(null);
          setAnalyzing(false);
          return;
        }
      }

      // Transparent deterministic demonstration mode fallback
      const demoRecord = runDeterministicVisionAnalysis(
        pendingMedia.name,
        pendingMedia.type,
        pendingMedia.url,
        localityHint,
        operatorNotes
      );
      onAddAnalysis(demoRecord);
      setSelectedId(demoRecord.id);
      setPendingMedia(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to analyze media.");
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Upload Panel */}
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              AI Image & Video Disaster Intelligence
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {aiConfigured && !isOffline
                ? "AI-Assisted Vision ready (Gemini) with transparent rule-based fallback for video/offline."
                : "DEMO RULE-BASED ANALYSIS MODE active — no API key required. Simulated detections are transparently labelled."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowOverlays((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10223B] border border-sky-400/20 text-xs font-medium text-slate-200 hover:border-cyan-400/50"
          >
            <Eye className="h-3.5 w-3.5 text-cyan-400" />
            {showOverlays ? "Hide Detection Boxes" : "Show Detection Boxes"}
          </button>
        </div>

        {/* Upload Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-[#07111F] border border-sky-400/15 rounded-xl p-3.5 items-end">
          <div className="lg:col-span-4 space-y-1">
            <label htmlFor="vision-file-upload" className="block text-xs font-medium text-slate-300">
              Upload Disaster Photo, Drone, Satellite or Video
            </label>
            <label
              htmlFor="vision-file-upload"
              className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-cyan-400/40 bg-[#0C1A2E] hover:bg-[#10223B] text-xs text-cyan-200 cursor-pointer transition-colors"
            >
              <Upload className="h-4 w-4 shrink-0" />
              <span className="truncate">{pendingMedia ? pendingMedia.name : "Choose image or video file..."}</span>
              <input
                id="vision-file-upload"
                type="file"
                accept="image/*,video/*"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label htmlFor="vision-locality" className="block text-xs font-medium text-slate-300">
              Cuddalore Locality Context
            </label>
            <select
              id="vision-locality"
              value={localityHint}
              onChange={(e) => setLocalityHint(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0C1A2E] border border-sky-400/20 text-xs text-slate-100"
            >
              {CUDDALORE_HUBS.map((h) => (
                <option key={h.id} value={h.name}>
                  {h.name} ({h.tamilName})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3 space-y-1">
            <label htmlFor="vision-notes" className="block text-xs font-medium text-slate-300">
              Operator Observations (Optional)
            </label>
            <input
              id="vision-notes"
              type="text"
              value={operatorNotes}
              onChange={(e) => setOperatorNotes(e.target.value)}
              placeholder="e.g., coastal road flooded, roof debris..."
              className="w-full px-3 py-2 rounded-lg bg-[#0C1A2E] border border-sky-400/20 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="lg:col-span-2">
            <button
              type="button"
              disabled={!pendingMedia || analyzing}
              onClick={handleAnalyzePending}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs transition-colors"
            >
              <ScanEye className="h-4 w-4" />
              {analyzing ? "Analyzing..." : "Analyze Media"}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="vis-cat-filter" className="text-slate-400">
              Detection Filter:
            </label>
            <select
              id="vis-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as DetectionCategory | "All")}
              className="px-2.5 py-1.5 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100"
            >
              <option value="All">All Categories</option>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="vis-sev-filter" className="text-slate-400">
              Severity:
            </label>
            <select
              id="vis-sev-filter"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as Severity | "All")}
              className="px-2.5 py-1.5 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100"
            >
              <option value="All">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Moderate">Moderate</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Viewer & Sidebar List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Media Gallery List */}
        <div className="xl:col-span-4 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-3 space-y-2 max-h-[600px] overflow-y-auto">
          <p className="text-xs font-semibold text-slate-300 px-1">
            Reconnaissance Feed ({filteredList.length})
          </p>
          {filteredList.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No media analyses match the selected filters.
            </p>
          ) : (
            filteredList.map((item) => {
              const isSelected = activeRecord?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition-colors flex items-start gap-3 ${
                    isSelected
                      ? "bg-cyan-500/10 border-cyan-400/45"
                      : "bg-[#07111F] border-sky-400/10 hover:border-sky-400/30"
                  }`}
                >
                  <div className="h-14 w-20 rounded bg-slate-900 overflow-hidden shrink-0 flex items-center justify-center">
                    {item.mediaType === "video" ? (
                      <Film className="h-5 w-5 text-cyan-400" />
                    ) : (
                      <img
                        src={item.mediaUrl}
                        alt={item.locality}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <SeverityIndicator severity={item.severity} lang={lang} compact />
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {item.confidence}%
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-white truncate">{item.locality}</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {item.analysisMode} · {item.detections.length} detections
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Active Inspection Viewport */}
        <div className="xl:col-span-8 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-4">
          {activeRecord ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs text-amber-300 font-medium">
                    <span>{activeRecord.analysisMode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-400">{formatIstDateTime(activeRecord.capturedAtIst)}</span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-white mt-0.5">
                    {activeRecord.locality} — {tDisaster(activeRecord.disasterType, lang)}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <SeverityIndicator severity={activeRecord.severity} lang={lang} />
                  <button
                    type="button"
                    onClick={() =>
                      onSendToGeoref(activeRecord.mediaUrl, activeRecord.locality, activeRecord.id)
                    }
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-xs font-medium hover:bg-cyan-500/25 transition-colors"
                  >
                    Georeference (GPS-Free)
                  </button>
                </div>
              </div>

              {/* Media Frame with Bounding Boxes */}
              <div className="relative rounded-xl overflow-hidden border border-sky-400/20 bg-[#07111F] aspect-video">
                {activeRecord.mediaType === "video" ? (
                  <video src={activeRecord.mediaUrl} controls className="w-full h-full object-contain" />
                ) : (
                  <img
                    src={activeRecord.mediaUrl}
                    alt={activeRecord.locality}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}

                {showOverlays &&
                  activeRecord.mediaType === "image" &&
                  activeRecord.detections
                    .filter((d) => categoryFilter === "All" || d.category === categoryFilter)
                    .map((box) => (
                      <div
                        key={box.id}
                        style={{
                          left: `${box.x}%`,
                          top: `${box.y}%`,
                          width: `${box.w}%`,
                          height: `${box.h}%`,
                        }}
                        className="absolute border-2 border-cyan-400 bg-cyan-500/10 pointer-events-none"
                      >
                        <span
                          className={`absolute left-0 ${
                            box.y < 10 ? "top-0" : "-top-5"
                          } whitespace-nowrap bg-[#07111F]/95 border border-cyan-400/50 text-cyan-200 text-[10px] font-mono px-1.5 py-0.5 leading-tight rounded-xs shadow`}
                        >
                          {box.label} ({box.confidence}%)
                        </span>
                      </div>
                    ))}
              </div>

              {/* Metrics & Observations */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3">
                  <p className="text-slate-400">Overall Confidence</p>
                  <p className="font-mono tabular-nums text-base font-bold text-cyan-300 mt-1">
                    {activeRecord.confidence}%
                  </p>
                </div>
                <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3">
                  <p className="text-slate-400">Potentially Affected</p>
                  <p className="text-slate-100 font-medium mt-1">
                    {activeRecord.potentiallyAffectedRange}
                  </p>
                </div>
                <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3">
                  <p className="text-slate-400">Flood Depth Indicator</p>
                  <p className="text-slate-100 font-medium mt-1">
                    {activeRecord.floodDepthIndicator}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 space-y-1.5">
                  <p className="font-semibold text-slate-200">Detected Categories</p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeRecord.detections.map((d) => (
                      <span
                        key={d.id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0C1A2E] border border-sky-400/15 text-slate-200"
                      >
                        <CheckCircle2 className="h-3 w-3 text-cyan-400" />
                        {CATEGORY_LABELS[d.category]} ({d.confidence}%)
                      </span>
                    ))}
                  </div>
                </div>

                <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 space-y-1.5">
                  <p className="font-semibold text-slate-200">Observations & Recommended Response</p>
                  <ul className="list-disc pl-4 space-y-1 text-slate-300">
                    {activeRecord.observations.map((obs, idx) => (
                      <li key={idx}>{obs}</li>
                    ))}
                  </ul>
                  <p className="text-cyan-200 font-medium pt-1">
                    Response: {activeRecord.recommendedResponse}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="py-16 text-center text-xs text-slate-400 space-y-2">
              <ImageIcon className="h-8 w-8 mx-auto text-slate-500" />
              <p>Select or upload disaster imagery to inspect detections.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
