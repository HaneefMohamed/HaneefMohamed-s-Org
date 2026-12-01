export type Language = "en" | "ta";

export type ModuleId =
  | "dashboard"
  | "quickstart"
  | "map"
  | "incidents"
  | "vision"
  | "damage"
  | "georef"
  | "agents"
  | "saved"
  | "missions"
  | "resources"
  | "monitoring"
  | "reports"
  | "help"
  | "settings";

export type Severity = "Critical" | "High" | "Moderate" | "Low" | "Unknown";

export type DisasterType =
  | "Flood"
  | "Cyclone"
  | "Heavy Rainfall"
  | "Coastal Inundation"
  | "Storm Surge"
  | "Waterlogging"
  | "Infrastructure Damage";

export type DetectionCategory =
  | "human_presence"
  | "vehicle"
  | "building"
  | "damaged_building"
  | "flooded_area"
  | "waterlogging"
  | "blocked_road"
  | "debris"
  | "infrastructure_damage"
  | "rescue_access_point";

export type VerificationStatus = "Unverified" | "Under Review" | "Approved";

export type MissionStage = "Pending" | "Approved" | "Assigned" | "In Progress" | "Completed";

export type ResourceCategory =
  | "Ambulances"
  | "Rescue Boats"
  | "Rescue Teams"
  | "Medical Kits"
  | "Food Supplies"
  | "Drinking Water"
  | "Temporary Shelters"
  | "Emergency Vehicles";

export type GeorefSource =
  | "Manual Map Selection"
  | "Manual Coordinate Entry"
  | "Verified Ground-Control Landmark"
  | "Drone Survey Reference"
  | "Field Volunteer Report";

export type LocationConfidence = "High" | "Medium" | "Low";

export interface DetectionBox {
  id: string;
  category: DetectionCategory;
  label: string;
  confidence: number; // 0..100
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  w: number; // percentage 0..100
  h: number; // percentage 0..100
}

export interface VisionAnalysisRecord {
  id: string;
  mediaName: string;
  mediaType: "image" | "video";
  mediaUrl: string;
  capturedAtIst: string;
  locality: string;
  analysisMode: "DEMO RULE-BASED" | "AI-ASSISTED (GEMINI)";
  disasterType: DisasterType;
  severity: Severity;
  confidence: number;
  potentiallyAffectedRange: string;
  floodDepthIndicator: string;
  detections: DetectionBox[];
  observations: string[];
  recommendedResponse: string;
  linkedIncidentId?: string;
}

export interface DisasterIncident {
  id: string;
  title: string;
  taluk: string;
  locality: string;
  lat: number;
  lng: number;
  disasterType: DisasterType;
  severity: Severity;
  affectedPeopleEstimate: number;
  affectedAreaSqKm: number;
  floodDepthMeters: number | null;
  roadAccessibility: "Clear" | "Partially Blocked" | "Blocked" | "Submerged" | "Unknown";
  buildingDamageLevel: "Severe" | "Moderate" | "Minor" | "None" | "Unknown";
  infrastructureImpact: string;
  coastalInundationRisk: boolean;
  georefSource: GeorefSource;
  groundControlRef: string;
  locationConfidence: LocationConfidence;
  timestampIso: string;
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  imageUrl?: string;
  visionAnalysisId?: string;
  recommendedAction: string;
  isDemoData: boolean;
  notes?: string;
  timeline?: IncidentTimelineEvent[];
}

export interface IncidentTimelineEvent {
  id: string;
  timestampIso: string;
  actor: string;
  action: string;
  detail: string;
}

export interface CuddaloreHub {
  id: string;
  name: string;
  tamilName: string;
  lat: number;
  lng: number;
  elevationM: number;
  coastalExposure: "High" | "Moderate" | "Low";
  riskScore: number;
  rainfallMm24h: number;
  temperatureC: number;
  statusNote: string;
}

export interface MapInfrastructureAsset {
  id: string;
  name: string;
  kind: "hospital" | "shelter" | "rescue_team" | "critical_infra" | "blocked_road" | "coastal_zone";
  taluk: string;
  lat: number;
  lng: number;
  capacityOrStatus: string;
  isDemoData: boolean;
}

export interface FloodZonePolygon {
  id: string;
  name: string;
  taluk: string;
  severity: Severity;
  estimatedAreaSqKm: number;
  coordinates: [number, number][];
}

export interface GroundControlLandmark {
  id: string;
  name: string;
  taluk: string;
  lat: number;
  lng: number;
  referenceCode: string;
}

export interface RescueResource {
  id: string;
  name: string;
  category: ResourceCategory;
  totalQuantity: number;
  deployedQuantity: number;
  unit: string;
  location: string;
  status: "Available" | "Partially Deployed" | "Fully Deployed" | "Maintenance";
  assignedMissionId?: string;
  isDemoData: boolean;
}

export interface RescueMission {
  id: string;
  code: string;
  title: string;
  incidentId: string;
  locationName: string;
  taluk: string;
  lat: number;
  lng: number;
  priority: Severity;
  stage: MissionStage;
  assignedTeam: string;
  requiredTeams: number;
  requiredAmbulances: number;
  requiredBoats: number;
  medicalKitsRequired: number;
  foodWaterPackets: number;
  shelterCapacityNeeded: number;
  roadAccessibility: string;
  recommendedAction: string;
  estimatedCostInr: number;
  createdAtIso: string;
  humanApproved: boolean;
  approvedBy?: string;
  isDemoData: boolean;
}

export interface AgentStepOutput {
  agentNumber: 1 | 2 | 3 | 4 | 5;
  agentName: string;
  purpose: string;
  status: "idle" | "running" | "completed" | "error";
  taskLabel: string;
  inputSummary: string;
  outputSummary: string;
  recommendation: string;
  explanationWhy: string;
  confidence: number;
  highlights: string[];
  modeLabel: "DEMO RULE-BASED" | "AI-ASSISTED";
}

export interface AgentWorkflowRun {
  id: string;
  incidentId: string;
  executedAtIso: string;
  mode: "DEMO RULE-BASED" | "AI-ASSISTED";
  steps: AgentStepOutput[];
  combinedRecommendation: string;
  explanationSummary: string[];
  operationalRisks: string[];
  recommendedRoute: string;
  suggestedMission: Omit<RescueMission, "id" | "code" | "createdAtIso" | "humanApproved">;
  humanApprovalStatus: "Awaiting Human Approval" | "Approved & Converted to Mission";
}

export interface SavedAssessment {
  id: string;
  title: string;
  incidentId: string;
  locality: string;
  taluk: string;
  disasterType: DisasterType;
  severity: Severity;
  lat: number;
  lng: number;
  savedAtIso: string;
  summary: string;
  visionRecordId?: string;
  agentRun?: AgentWorkflowRun;
  isDemoData: boolean;
}

export interface MonitoringBulletin {
  id: string;
  agency: "IMD" | "CWC" | "NDMA" | "TNSDMA" | "Cuddalore District Admin" | "ISRO / NRSC Bhuvan" | "Survey of India";
  title: string;
  disasterType: DisasterType;
  severity: Severity;
  taluk: string;
  summary: string;
  issuedAtIso: string;
  isDemoData: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: Severity;
  timestampIso: string;
  read: boolean;
  targetModule: ModuleId;
}

export type Detection = DetectionBox;
export type Facility = MapInfrastructureAsset;
export type Zone = FloodZonePolygon;
export type AgentResult = AgentStepOutput;

export interface Team {
  id: string;
  name: string;
  taluk: string;
  status: "Standby" | "Dispatched" | "Engaged";
  lat: number;
  lng: number;
  personnelCount: number;
  specialty: string;
  isDemoData: boolean;
}

export interface DeliverableItem {
  id: string;
  requirement: string;
  featureMapping: string;
  evidenceModule: ModuleId;
  status: "Implemented" | "Simulated (Demo)";
  details: string;
}

export interface EdgePipelineStage {
  id: "capture" | "decode" | "yolo" | "georef" | "output";
  label: string;
  hardwareBlock: string;
  latencyMs: number;
  detail: string;
}

