import { DisasterType, Language, ModuleId, Severity } from "../types/resq";

export function formatIstDate(isoString: string | Date): string {
  const date = typeof isoString === "string" ? new Date(isoString) : isoString;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);

  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  return `${day}-${month}-${year}`;
}

export function formatIstTime(isoString: string | Date, includeSeconds = false): string {
  const date = typeof isoString === "string" ? new Date(isoString) : isoString;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    ...(includeSeconds ? { second: "2-digit" } : {}),
    hour12: false,
  }).format(date);
}

export function formatIstDateTime(isoString: string | Date): string {
  return `${formatIstDate(isoString)} ${formatIstTime(isoString)} IST`;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDistanceKm(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatAreaSqKm(sqKm: number): string {
  if (sqKm < 0.01) {
    return `${Math.round(sqKm * 1_000_000)} m²`;
  }
  return `${sqKm.toFixed(2)} km²`;
}

export const NAV_LABELS: Record<ModuleId, { en: string; ta: string }> = {
  dashboard: { en: "Command Centre", ta: "கட்டுப்பாட்டு மையம்" },
  quickstart: { en: "Guided Assessment", ta: "வழிகாட்டப்பட்ட மதிப்பீடு" },
  map: { en: "Cuddalore Map", ta: "கடலூர் வரைபடம்" },
  incidents: { en: "Incident Manager", ta: "நிகழ்வு மேலாண்மை" },
  vision: { en: "AI Vision Analysis", ta: "AI காட்சி பகுப்பாய்வு" },
  damage: { en: "Damage Assessment", ta: "சேத மதிப்பீடு" },
  georef: { en: "GPS-Free Georef", ta: "GPS-இல்லா புவிக்குறியீடு" },
  agents: { en: "Five-Agent AI", ta: "ஐந்து-முகவர் AI" },
  saved: { en: "Saved Assessments", ta: "சேமித்த மதிப்பீடுகள்" },
  missions: { en: "Rescue Missions", ta: "மீட்புப் பணிகள்" },
  resources: { en: "Resources", ta: "வள மேலாண்மை" },
  monitoring: { en: "Alerts & Monitoring", ta: "எச்சரிக்கை & கண்காணிப்பு" },
  reports: { en: "Reports & Export", ta: "அறிக்கைகள் & ஏற்றுமதி" },
  help: { en: "Help Centre", ta: "உதவி மையம்" },
  settings: { en: "Settings", ta: "அமைப்புகள்" },
};

export const SEVERITY_LABELS: Record<Severity, { en: string; ta: string }> = {
  Critical: { en: "Critical", ta: "மிக தீவிரம்" },
  High: { en: "High", ta: "அதிகம்" },
  Moderate: { en: "Moderate", ta: "மிதமானது" },
  Low: { en: "Low", ta: "குறைவு" },
  Unknown: { en: "Unknown", ta: "அறியப்படாதது" },
};

export const DISASTER_LABELS: Record<DisasterType, { en: string; ta: string }> = {
  Flood: { en: "Flood", ta: "வெள்ளம்" },
  Cyclone: { en: "Cyclone", ta: "புயல்" },
  "Heavy Rainfall": { en: "Heavy Rainfall", ta: "கனமழை" },
  "Coastal Inundation": { en: "Coastal Inundation", ta: "கடலோர நீரேற்றம்" },
  "Storm Surge": { en: "Storm Surge", ta: "கடல் அலை உயர்வு" },
  Waterlogging: { en: "Waterlogging", ta: "நீர் தேக்கம்" },
  "Infrastructure Damage": { en: "Infrastructure Damage", ta: "உள்கட்டமைப்பு சேதம்" },
};

export const UI_TEXT = {
  appSubtitle: {
    en: "Cuddalore District, Tamil Nadu, India",
    ta: "கடலூர் மாவட்டம், தமிழ்நாடு, இந்தியா",
  },
  tagline: {
    en: "See the Disaster. Understand the Impact. Save Lives.",
    ta: "பேரிடரைக் காண்க. தாக்கத்தை அறிக. உயிர்களைக் காப்போம்.",
  },
  demoBadge: {
    en: "DEMO DATA",
    ta: "மாதிரி தரவு (DEMO)",
  },
  gpsFreeBadge: {
    en: "GPS-Free Architecture",
    ta: "GPS-இல்லா அமைப்பு",
  },
  online: {
    en: "Online",
    ta: "இணைப்பில்",
  },
  offline: {
    en: "Offline Mode",
    ta: "ஆஃப்லைன் நிலை",
  },
  runWorkflow: {
    en: "RUN AI RESPONSE WORKFLOW",
    ta: "AI பதில் பணிப்பாய்வை இயக்கு",
  },
  humanApprovalNote: {
    en: "Human approval required before any operational action",
    ta: "செயல்பாட்டு நடவடிக்கைக்கு முன் மனித ஒப்புதல் கட்டாயம்",
  },
  activeIncidents: {
    en: "Active Disaster Incidents",
    ta: "செயலில் உள்ள பேரிடர் நிகழ்வுகள்",
  },
  peopleAffected: {
    en: "People Potentially Affected",
    ta: "பாதிக்கப்படக்கூடிய மக்கள்",
  },
  criticalLocations: {
    en: "Critical Damage Locations",
    ta: "மிக தீவிர சேத இடங்கள்",
  },
  rescueMissions: {
    en: "Rescue Missions",
    ta: "மீட்புப் பணிகள்",
  },
  availableResources: {
    en: "Available Emergency Resources",
    ta: "கிடைக்கும் அவசர வளங்கள்",
  },
  aiStatus: {
    en: "AI Analysis Mode",
    ta: "AI பகுப்பாய்வு நிலை",
  },
  quickActions: {
    en: "Quick Command Actions",
    ta: "விரைவு கட்டளை செயல்கள்",
  },
  openMap: {
    en: "Open Cuddalore Map",
    ta: "கடலூர் வரைபடம்",
  },
  georefPhoto: {
    en: "GPS-Free Georeference",
    ta: "GPS-இல்லா புவிக்குறியீடு",
  },
  analyzeImagery: {
    en: "Analyze Disaster Media",
    ta: "காட்சி பகுப்பாய்வு",
  },
  launchAgents: {
    en: "Launch Five-Agent AI",
    ta: "ஐந்து-முகவர் AI",
  },
  startNewAssessment: {
    en: "START NEW ASSESSMENT",
    ta: "புதிய மதிப்பீட்டைத் தொடங்கு",
  },
  whatNext: {
    en: "What should I do next?",
    ta: "அடுத்து என்ன செய்ய வேண்டும்?",
  },
  globalSearchPlaceholder: {
    en: "Search incidents, locations, missions, resources...",
    ta: "நிகழ்வுகள், இடங்கள், பணிகள், வளங்களைத் தேடு...",
  },
  aiResponseRecommendation: {
    en: "AI RESPONSE RECOMMENDATION",
    ta: "AI பதில் பரிந்துரை",
  },
} as const;

export function t(key: keyof typeof UI_TEXT, lang: Language): string {
  return UI_TEXT[key][lang];
}

export function tNav(id: ModuleId, lang: Language): string {
  return NAV_LABELS[id][lang];
}

export function tSeverity(sev: Severity, lang: Language): string {
  return SEVERITY_LABELS[sev][lang];
}

export function tDisaster(type: DisasterType, lang: Language): string {
  return DISASTER_LABELS[type][lang];
}
