import {
  SEED_BULLETINS,
  SEED_INCIDENTS,
  SEED_MISSIONS,
  SEED_NOTIFICATIONS,
  SEED_RESOURCES,
  SEED_VISION_ANALYSES,
} from "../data/cuddaloreSeed";
import {
  AppNotification,
  DisasterIncident,
  Language,
  MonitoringBulletin,
  RescueMission,
  RescueResource,
  SavedAssessment,
  VisionAnalysisRecord,
} from "../types/resq";

const STORAGE_KEYS = {
  incidents: "resq_ai_cuddalore_incidents_v1",
  missions: "resq_ai_cuddalore_missions_v1",
  resources: "resq_ai_cuddalore_resources_v1",
  vision: "resq_ai_cuddalore_vision_v1",
  bulletins: "resq_ai_cuddalore_bulletins_v1",
  notifications: "resq_ai_cuddalore_notifications_v1",
  savedAssessments: "resq_ai_cuddalore_saved_assessments_v1",
  language: "resq_ai_cuddalore_lang_v1",
  offlineSim: "resq_ai_cuddalore_offline_sim_v1",
} as const;

const SEED_SAVED_ASSESSMENTS: SavedAssessment[] = [
  {
    id: "sav-101",
    title: "Devanampattinam Coastal Flood Assessment (Demo Snapshot)",
    incidentId: "inc-101",
    locality: "Devanampattinam Coastal Sector",
    taluk: "Cuddalore",
    disasterType: "Coastal Inundation",
    severity: "Critical",
    lat: 11.7435,
    lng: 79.7862,
    savedAtIso: "2026-11-30T19:48:00+05:30",
    summary:
      "DEMO DATA: Drone survey georeferenced via TN-CUD-GCL-01. Boat evacuation prioritised for ~220 residents to Govt. Hr. Sec. School Shelter.",
    visionRecordId: "vis-101",
    isDemoData: true,
  },
  {
    id: "sav-102",
    title: "Panruti SH-9 Road Washout & Utility Hazard (Demo Snapshot)",
    incidentId: "inc-102",
    locality: "Panruti Highway Km 14",
    taluk: "Panruti",
    disasterType: "Infrastructure Damage",
    severity: "High",
    lat: 11.7662,
    lng: 79.5891,
    savedAtIso: "2026-11-30T19:05:00+05:30",
    summary:
      "DEMO DATA: Fallen banyan tree and leaning 11kV pole blocking SH-9. Detour routed via Neyveli–Kurinjipadi corridor.",
    visionRecordId: "vis-102",
    isDemoData: true,
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export interface PersistedState {
  incidents: DisasterIncident[];
  missions: RescueMission[];
  resources: RescueResource[];
  visionAnalyses: VisionAnalysisRecord[];
  bulletins: MonitoringBulletin[];
  notifications: AppNotification[];
  savedAssessments: SavedAssessment[];
  language: Language;
  offlineSimulated: boolean;
}

export function loadPersistedState(): PersistedState {
  return {
    incidents: safeRead(STORAGE_KEYS.incidents, SEED_INCIDENTS),
    missions: safeRead(STORAGE_KEYS.missions, SEED_MISSIONS),
    resources: safeRead(STORAGE_KEYS.resources, SEED_RESOURCES),
    visionAnalyses: safeRead(STORAGE_KEYS.vision, SEED_VISION_ANALYSES),
    bulletins: safeRead(STORAGE_KEYS.bulletins, SEED_BULLETINS),
    notifications: safeRead(STORAGE_KEYS.notifications, SEED_NOTIFICATIONS),
    savedAssessments: safeRead(STORAGE_KEYS.savedAssessments, SEED_SAVED_ASSESSMENTS),
    language: safeRead<Language>(STORAGE_KEYS.language, "en"),
    offlineSimulated: safeRead<boolean>(STORAGE_KEYS.offlineSim, false),
  };
}

export function saveIncidents(incidents: DisasterIncident[]) {
  safeWrite(STORAGE_KEYS.incidents, incidents);
}
export function saveMissions(missions: RescueMission[]) {
  safeWrite(STORAGE_KEYS.missions, missions);
}
export function saveResources(resources: RescueResource[]) {
  safeWrite(STORAGE_KEYS.resources, resources);
}
export function saveVisionAnalyses(vision: VisionAnalysisRecord[]) {
  safeWrite(STORAGE_KEYS.vision, vision);
}
export function saveBulletins(bulletins: MonitoringBulletin[]) {
  safeWrite(STORAGE_KEYS.bulletins, bulletins);
}
export function saveNotifications(notifications: AppNotification[]) {
  safeWrite(STORAGE_KEYS.notifications, notifications);
}
export function saveSavedAssessments(items: SavedAssessment[]) {
  safeWrite(STORAGE_KEYS.savedAssessments, items);
}
export function saveLanguage(language: Language) {
  safeWrite(STORAGE_KEYS.language, language);
}
export function saveOfflineSimulated(flag: boolean) {
  safeWrite(STORAGE_KEYS.offlineSim, flag);
}

export function resetAllDemoData(): PersistedState {
  Object.values(STORAGE_KEYS).forEach((key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  });
  return {
    incidents: SEED_INCIDENTS,
    missions: SEED_MISSIONS,
    resources: SEED_RESOURCES,
    visionAnalyses: SEED_VISION_ANALYSES,
    bulletins: SEED_BULLETINS,
    notifications: SEED_NOTIFICATIONS,
    savedAssessments: SEED_SAVED_ASSESSMENTS,
    language: "en",
    offlineSimulated: false,
  };
}
