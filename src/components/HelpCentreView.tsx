import {
  Activity,
  BookmarkCheck,
  Bot,
  Compass,
  Crosshair,
  FileBarChart2,
  HelpCircle,
  LayoutDashboard,
  Map as MapIcon,
  Navigation,
  Package,
  ScanEye,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { ModuleId } from "../types/resq";

interface HelpCentreViewProps {
  onNavigateModule: (id: ModuleId) => void;
}

const GUIDE_CARDS: {
  id: ModuleId;
  title: string;
  summary: string;
  howTo: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    id: "quickstart",
    title: "Guided 7-Step Assessment",
    summary: "Best starting point for first-time users and evaluators.",
    howTo: "Walk through selecting a disaster type, uploading media, clicking the Cuddalore map, running 5 AI agents, and approving a rescue plan.",
    icon: Sparkles,
  },
  {
    id: "dashboard",
    title: "Command Centre Dashboard",
    summary: "District-wide operational overview and next-step guidance.",
    howTo: "Check 'What should I do next?', monitor active incidents, alerts, mission status, and jump straight to priority items.",
    icon: LayoutDashboard,
  },
  {
    id: "map",
    title: "Cuddalore Geospatial Map",
    summary: "Interactive Leaflet map focused exclusively on Cuddalore District.",
    howTo: "Filter by disaster or severity, toggle shelters/hospitals/flood layers, click markers for details, or click Manual Location Select.",
    icon: MapIcon,
  },
  {
    id: "georef",
    title: "GPS-Free Georeferencing",
    summary: "Pinpoint incidents without GPS, GPRS, or browser location permissions.",
    howTo: "Click on the reference map, enter coordinates manually, or choose a verified Ground-Control Landmark and save the record.",
    icon: Crosshair,
  },
  {
    id: "vision",
    title: "AI Vision Analysis",
    summary: "Inspect disaster photos, drone images, and videos for hazards.",
    howTo: "Upload a photo/video or pick a built-in Cuddalore sample to see bounding boxes, severity, and recommended actions.",
    icon: ScanEye,
  },
  {
    id: "agents",
    title: "Five-Agent AI Command System",
    summary: "Five cooperating agents analyze damage, survivors, routes, and resources.",
    howTo: "Select an incident, click RUN AI RESPONSE WORKFLOW, review the AI Explanation Panel, and approve before creating a mission.",
    icon: Bot,
  },
  {
    id: "incidents",
    title: "Incident Manager & Timeline",
    summary: "Create, edit, search, and audit incident history.",
    howTo: "Filter records by severity or verification status and inspect the chronological timeline of every action taken.",
    icon: ShieldAlert,
  },
  {
    id: "saved",
    title: "Saved Assessments",
    summary: "Archive of completed assessments and AI explanations.",
    howTo: "Revisit past assessments, export PDF dossiers, or re-run any saved snapshot through the five-agent pipeline.",
    icon: BookmarkCheck,
  },
  {
    id: "missions",
    title: "Rescue Mission Planner",
    summary: "Manage mission stages from Pending to Completed.",
    howTo: "Review team/boat/ambulance needs, approve pending plans, and advance stages. Never auto-dispatches real emergency services.",
    icon: Navigation,
  },
  {
    id: "resources",
    title: "Resource Management",
    summary: "Track boats, ambulances, medical kits, food, water, and shelters.",
    howTo: "Deploy or recall units, assign pools to missions, and add new resource staging hubs.",
    icon: Package,
  },
  {
    id: "monitoring",
    title: "Alerts & Monitoring",
    summary: "Hazard monitoring with Indian agency context (DEMO DATA).",
    howTo: "Inspect illustrative IMD/CWC/TNSDMA-style bulletins and taluk rainfall charts.",
    icon: Activity,
  },
  {
    id: "reports",
    title: "Reports & Export Centre",
    summary: "Generate structured reports and spatial exports.",
    howTo: "Download PDF dossiers, CSV spreadsheets, or GeoJSON feature collections in one click.",
    icon: FileBarChart2,
  },
];

export function HelpCentreView({ onNavigateModule }: HelpCentreViewProps) {
  return (
    <div className="space-y-4">
      <div className="bg-[#0C1A2E] border border-cyan-400/25 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold">
            <HelpCircle className="h-4 w-4" />
            <span>Operator Onboarding & Documentation</span>
          </div>
          <h1 className="font-display text-xl font-bold text-white">
            RESQ-AI Help Centre
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            New to RESQ-AI? Start with the 7-Step Guided Assessment, or explore any module below. All demonstration records are clearly marked DEMO DATA and never require paid API keys or device GPS.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateModule("quickstart")}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0"
        >
          <Compass className="h-4 w-4" />
          Launch 7-Step Guided Assessment
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {GUIDE_CARDS.map(({ id, title, summary, howTo, icon: Icon }) => (
          <div
            key={id}
            className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-col justify-between space-y-3"
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-[#07111F] border border-sky-400/20 flex items-center justify-center">
                  <Icon className="h-4 w-4 text-cyan-300" />
                </div>
                <h2 className="font-display text-sm font-bold text-white">{title}</h2>
              </div>
              <p className="text-xs font-medium text-cyan-200/90">{summary}</p>
              <p className="text-xs text-slate-300 leading-relaxed">{howTo}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule(id)}
              className="touch-target w-full py-2 px-3 rounded-lg bg-[#10223B] hover:bg-[#173255] border border-sky-400/20 text-xs font-medium text-slate-100 transition-colors"
            >
              Open {title}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
