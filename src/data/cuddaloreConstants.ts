import {
  DeliverableItem,
  DetectionCategory,
  EdgePipelineStage,
  Team,
} from "../types/resq";

export const DETECTION_CATEGORY_LABELS: Record<DetectionCategory, string> = {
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

export const HISTORICAL_DEMO_SERIES = [
  { season: "2021 NE Monsoon (Demo)", incidents: 14, affected: 620 },
  { season: "2022 Mandous Drill (Demo)", incidents: 9, affected: 410 },
  { season: "2023 Michaung Spillover (Demo)", incidents: 12, affected: 530 },
  { season: "2024 Fengal Rain Event (Demo)", incidents: 18, affected: 890 },
  { season: "Current Active Scenario (Demo)", incidents: 6, affected: 560 },
];

export const SEED_TEAMS: Team[] = [
  {
    id: "team-sdrf-1",
    name: "TN SDRF Coastal Boat Unit Alpha",
    taluk: "Cuddalore",
    status: "Dispatched",
    lat: 11.744,
    lng: 79.776,
    personnelCount: 18,
    specialty: "Coastal Flood & Inflatable Boat Rescue",
    isDemoData: true,
  },
  {
    id: "team-ndrf-2",
    name: "NDRF Heavy Clearance Squad Bravo",
    taluk: "Panruti",
    status: "Engaged",
    lat: 11.771,
    lng: 79.561,
    personnelCount: 24,
    specialty: "Road Clearance & Utility Isolation",
    isDemoData: true,
  },
  {
    id: "team-med-3",
    name: "District Mobile Medical Unit 04",
    taluk: "Chidambaram",
    status: "Standby",
    lat: 11.402,
    lng: 79.691,
    personnelCount: 8,
    specialty: "Triage & Shelter Medical Support",
    isDemoData: true,
  },
];

export const DELIVERABLES_CHECKLIST: DeliverableItem[] = [
  {
    id: "del-fusion",
    requirement: "Multi-Source Data Fusion",
    featureMapping: "Vision + GCL + Cuddalore Hydrology & Infrastructure Engine",
    evidenceModule: "dashboard",
    status: "Implemented",
    details: "Combines uploaded imagery, manual coordinates, taluk risk indices, and shelter/hospital layers.",
  },
  {
    id: "del-detection",
    requirement: "Disaster Object & Hazard Detection",
    featureMapping: "AI Image & Video Intelligence (10 Hazard Categories)",
    evidenceModule: "vision",
    status: "Implemented",
    details: "Bounding-box detection overlays with confidence scores and category/severity filtering.",
  },
  {
    id: "del-georef",
    requirement: "GPS-Free Georeferencing",
    featureMapping: "Manual Map, Ground-Control Landmarks & 3D Pinhole Projection",
    evidenceModule: "georef",
    status: "Implemented",
    details: "Projects UAV/camera pixels to WGS84 coordinates using altitude, pitch, heading, and focal length without GPS.",
  },
  {
    id: "del-spatial",
    requirement: "Spatial Proximity & Route Reasoning",
    featureMapping: "Haversine Shelter, Hospital & Bypass Solver",
    evidenceModule: "map",
    status: "Implemented",
    details: "Computes distances to nearest shelters/hospitals and flags blocked or submerged corridors.",
  },
  {
    id: "del-agents",
    requirement: "Five-Agent Coordinated Pipeline",
    featureMapping: "Sequential 5-Agent Orchestration + Human Gate",
    evidenceModule: "agents",
    status: "Implemented",
    details: "Agents 1–5 execute in order, passing hazard, triage, spatial, and inventory outputs into the final plan.",
  },
  {
    id: "del-recs",
    requirement: "Actionable Response Recommendations",
    featureMapping: "Priority Scoring Formula (0–100) & Resource Sizing",
    evidenceModule: "missions",
    status: "Implemented",
    details: "Ranks life-safety priority, estimates boats/teams/medical kits/INR budget, and requires human approval.",
  },
  {
    id: "del-annotated",
    requirement: "Annotated Media & Multi-Layer Map",
    featureMapping: "Detection Overlays, SAR/Optical Toggle & Before/After Slider",
    evidenceModule: "map",
    status: "Implemented",
    details: "Interactive Leaflet/offline SVG map with multi-temporal inundation progression and sensor explanation.",
  },
  {
    id: "del-exports",
    requirement: "GeoJSON, CSV & PDF Exports",
    featureMapping: "Formula-Safe CSV, WGS84 GeoJSON & jsPDF Dossiers",
    evidenceModule: "reports",
    status: "Implemented",
    details: "Exports validated GeoJSON FeatureCollections, CSV-injection-safe tables, and PDF incident briefings.",
  },
  {
    id: "del-edge",
    requirement: "Edge Deployment Pipeline",
    featureMapping: "Simulated NVIDIA Jetson Orin Nano 5-Stage Telemetry",
    evidenceModule: "vision",
    status: "Simulated (Demo)",
    details: "Models Capture → Decode → YOLO Inference → Pinhole Georef → Output with simulated FPS & latency.",
  },
  {
    id: "del-accuracy",
    requirement: "10 m Positional Accuracy Evaluation",
    featureMapping: "Checkpoint Haversine Mean Error Validator (≤ 10 m Pass/Fail)",
    evidenceModule: "georef",
    status: "Implemented",
    details: "Measures predicted vs ground-truth landmark error in metres and evaluates the 10 m operational threshold.",
  },
];

export interface EdgePreset {
  id: "balanced" | "high_res" | "low_power";
  label: string;
  fps: number;
  powerWatts: number;
  vramGb: number;
  stages: EdgePipelineStage[];
}

export const SIMULATED_EDGE_PIPELINE_PRESETS: EdgePreset[] = [
  {
    id: "balanced",
    label: "720p UAV Optical Stream (Simulated)",
    fps: 24.6,
    powerWatts: 15,
    vramGb: 3.1,
    stages: [
      { id: "capture", label: "1. Capture", hardwareBlock: "RTSP / MIPI CSI", latencyMs: 4.2, detail: "1280×720 frame grab (no GPS EXIF)" },
      { id: "decode", label: "2. Decode", hardwareBlock: "Jetson NVDEC", latencyMs: 5.8, detail: "H.264 hardware decode to NVMM" },
      { id: "yolo", label: "3. YOLO Inference", hardwareBlock: "TensorRT FP16", latencyMs: 18.4, detail: "YOLOv8s 10-class hazard detector" },
      { id: "georef", label: "4. Georeference", hardwareBlock: "ARM Cortex CPU", latencyMs: 3.1, detail: "Pinhole ray-plane WGS84 transform" },
      { id: "output", label: "5. Output", hardwareBlock: "ZeroMQ / GeoJSON", latencyMs: 2.5, detail: "Packet queued for DEOC command view" },
    ],
  },
  {
    id: "high_res",
    label: "1080p SAR + Optical Fusion (Simulated)",
    fps: 16.4,
    powerWatts: 25,
    vramGb: 4.8,
    stages: [
      { id: "capture", label: "1. Capture", hardwareBlock: "Dual Sensor Ingest", latencyMs: 6.1, detail: "1920×1080 RGB + SAR tile buffer" },
      { id: "decode", label: "2. Decode", hardwareBlock: "Jetson NVDEC", latencyMs: 8.4, detail: "Dual-stream frame alignment" },
      { id: "yolo", label: "3. YOLO Inference", hardwareBlock: "TensorRT FP16", latencyMs: 34.2, detail: "High-res small-person & boat detection" },
      { id: "georef", label: "4. Georeference", hardwareBlock: "ARM Cortex CPU", latencyMs: 4.0, detail: "GCL-refined ray intersection" },
      { id: "output", label: "5. Output", hardwareBlock: "LoRa / LTE Relay", latencyMs: 3.8, detail: "Compressed GeoJSON alert dispatch" },
    ],
  },
  {
    id: "low_power",
    label: "10W Battery Field Mode (Simulated)",
    fps: 12.8,
    powerWatts: 10,
    vramGb: 2.2,
    stages: [
      { id: "capture", label: "1. Capture", hardwareBlock: "USB3 Frame Grab", latencyMs: 7.0, detail: "960×540 keyframe sampling" },
      { id: "decode", label: "2. Decode", hardwareBlock: "Jetson NVDEC", latencyMs: 6.5, detail: "Low-power memory clock" },
      { id: "yolo", label: "3. YOLO Inference", hardwareBlock: "TensorRT INT8", latencyMs: 27.6, detail: "Quantized INT8 hazard model" },
      { id: "georef", label: "4. Georeference", hardwareBlock: "ARM Cortex CPU", latencyMs: 3.4, detail: "Pinhole ground projection" },
      { id: "output", label: "5. Output", hardwareBlock: "Offline SQLite/JSON", latencyMs: 2.9, detail: "Local cache sync for offline ops" },
    ],
  },
];

export const SAR_OPTICAL_EXPLANATIONS = {
  optical:
    "Optical RGB shows true-colour building damage and blocked roads when skies are clear.",
  sar:
    "SAR penetrates monsoon cloud cover and darkness to highlight standing floodwater backscatter (simulated overlay).",
} as const;
