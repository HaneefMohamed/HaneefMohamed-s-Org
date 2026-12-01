import { CUDDALORE_BOUNDS, CUDDALORE_HUBS } from "../data/cuddaloreSeed";
import {
  AgentStepOutput,
  AgentWorkflowRun,
  DetectionBox,
  DetectionCategory,
  DisasterIncident,
  DisasterType,
  MapInfrastructureAsset,
  ModuleId,
  RescueMission,
  RescueResource,
  SavedAssessment,
  Severity,
  VisionAnalysisRecord,
} from "../types/resq";
import { formatInr, formatIstDateTime } from "./localization";
import { sanitizeCsvFormulaCell } from "./security";

export interface CoordinateValidationResult {
  valid: boolean;
  withinDistrict: boolean;
  reason: string;
}

export function validateCuddaloreCoordinates(lat: number, lng: number): CoordinateValidationResult {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      valid: false,
      withinDistrict: false,
      reason: "Latitude and longitude must be valid decimal numbers.",
    };
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return {
      valid: false,
      withinDistrict: false,
      reason: "Coordinates are outside valid Earth WGS84 bounds.",
    };
  }

  const withinDistrict =
    lat >= CUDDALORE_BOUNDS.minLat &&
    lat <= CUDDALORE_BOUNDS.maxLat &&
    lng >= CUDDALORE_BOUNDS.minLng &&
    lng <= CUDDALORE_BOUNDS.maxLng;

  if (!withinDistrict) {
    return {
      valid: true,
      withinDistrict: false,
      reason: `Outside Cuddalore District bounds (${CUDDALORE_BOUNDS.minLat}°–${CUDDALORE_BOUNDS.maxLat}° N, ${CUDDALORE_BOUNDS.minLng}°–${CUDDALORE_BOUNDS.maxLng}° E).`,
    };
  }

  return {
    valid: true,
    withinDistrict: true,
    reason: "Valid coordinates inside Cuddalore District operational boundary.",
  };
}

export function calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function inferNearestTaluk(lat: number, lng: number): string {
  let nearest = CUDDALORE_HUBS[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const hub of CUDDALORE_HUBS) {
    const d = calculateDistanceKm(lat, lng, hub.lat, hub.lng);
    if (d < bestDist) {
      bestDist = d;
      nearest = hub;
    }
  }
  return nearest.name;
}

export interface NearbyAssetDistance {
  asset: MapInfrastructureAsset;
  distanceKm: number;
}

export function findNearestAssets(
  lat: number,
  lng: number,
  assets: MapInfrastructureAsset[],
  kindFilter?: MapInfrastructureAsset["kind"][],
  limit = 5
): NearbyAssetDistance[] {
  return assets
    .filter((a) => (!kindFilter ? true : kindFilter.includes(a.kind)))
    .map((asset) => ({
      asset,
      distanceKm: calculateDistanceKm(lat, lng, asset.lat, asset.lng),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);
}

export function runDeterministicVisionAnalysis(
  mediaName: string,
  mediaType: "image" | "video",
  mediaUrl: string,
  localityHint: string,
  notes?: string
): VisionAnalysisRecord {
  const lower = `${mediaName} ${localityHint} ${notes ?? ""}`.toLowerCase();

  let disasterType: DisasterType = "Flood";
  let severity: Severity = "High";
  let floodDepthIndicator = "Estimated surface water present; exact depth unverified (DEMO)";
  let affectedRange = "35–75 potentially affected individuals (heuristic estimate)";
  let recommendedResponse =
    "Verify road clearance on ground, dispatch local revenue/rescue inspection unit, and mark access corridor.";

  const detections: VisionAnalysisRecord["detections"] = [
    {
      id: `det-${Date.now()}-1`,
      category: "flooded_area",
      label: "Surface Flood / Standing Water",
      confidence: 86,
      x: 16,
      y: 44,
      w: 58,
      h: 42,
    },
    {
      id: `det-${Date.now()}-2`,
      category: "building",
      label: "Adjacent Structures",
      confidence: 83,
      x: 10,
      y: 18,
      w: 36,
      h: 30,
    },
  ];

  if (lower.includes("coast") || lower.includes("devanampattinam") || lower.includes("surge")) {
    disasterType = "Coastal Inundation";
    severity = "Critical";
    floodDepthIndicator = "0.7 m – 1.2 m estimated inundation indicator (DEMO RULE-BASED)";
    affectedRange = "150–240 coastal residents potentially impacted (unverified estimate)";
    recommendedResponse =
      "Stage shallow-draft inflatable boats at nearest dry junction and evacuate vulnerable residents to cyclone shelter.";
    detections.push(
      {
        id: `det-${Date.now()}-3`,
        category: "human_presence",
        label: "Visible Individuals Near Waterline",
        confidence: 78,
        x: 48,
        y: 72,
        w: 14,
        h: 16,
      },
      {
        id: `det-${Date.now()}-4`,
        category: "rescue_access_point",
        label: "Candidate Boat Approach",
        confidence: 81,
        x: 72,
        y: 54,
        w: 22,
        h: 28,
      }
    );
  } else if (lower.includes("road") || lower.includes("highway") || lower.includes("panruti") || lower.includes("tree")) {
    disasterType = "Infrastructure Damage";
    severity = "High";
    floodDepthIndicator = "0.2 m runoff / carriageway edge scour";
    affectedRange = "Transit disruption along corridor; direct structural occupancy low";
    recommendedResponse =
      "Close blocked carriageway segment, verify power line de-energization, and dispatch clearance vehicle.";
    detections.push(
      {
        id: `det-${Date.now()}-3`,
        category: "blocked_road",
        label: "Carriageway Obstruction / Debris",
        confidence: 90,
        x: 24,
        y: 36,
        w: 52,
        h: 34,
      },
      {
        id: `det-${Date.now()}-4`,
        category: "infrastructure_damage",
        label: "Utility / Pole Hazard",
        confidence: 84,
        x: 14,
        y: 18,
        w: 24,
        h: 44,
      }
    );
  } else if (lower.includes("roof") || lower.includes("harbour") || lower.includes("building") || lower.includes("cyclone")) {
    disasterType = "Cyclone";
    severity = "High";
    floodDepthIndicator = "Not measured (structural wind/surge assessment)";
    affectedRange = "15–40 occupants or workers near damaged structures";
    recommendedResponse =
      "Establish perimeter safety cordon around damaged roofing and clear metallic debris before access.";
    detections.push(
      {
        id: `det-${Date.now()}-3`,
        category: "damaged_building",
        label: "Damaged Roof / Wall Envelope",
        confidence: 88,
        x: 38,
        y: 16,
        w: 54,
        h: 44,
      },
      {
        id: `det-${Date.now()}-4`,
        category: "debris",
        label: "Scattered Structural Debris",
        confidence: 82,
        x: 26,
        y: 58,
        w: 62,
        h: 30,
      }
    );
  } else if (lower.includes("shelter") || lower.includes("school")) {
    disasterType = "Flood";
    severity = "Low";
    floodDepthIndicator = "0.0 m inside shelter courtyard; low-lying periphery wet";
    affectedRange = "100–160 evacuees staged safely in dry compound";
    recommendedResponse =
      "Maintain shelter logistics access and verify drinking water & medical kit stocks.";
    detections.push({
      id: `det-${Date.now()}-3`,
      category: "vehicle",
      label: "Emergency / Relief Vehicles",
      confidence: 89,
      x: 24,
      y: 55,
      w: 44,
      h: 22,
    });
  } else {
    detections.push({
      id: `det-${Date.now()}-3`,
      category: "waterlogging",
      label: "Urban / Street Waterlogging",
      confidence: 85,
      x: 20,
      y: 56,
      w: 64,
      h: 34,
    });
  }

  return {
    id: `vis-${Date.now()}`,
    mediaName,
    mediaType,
    mediaUrl,
    capturedAtIst: new Date().toISOString(),
    locality: localityHint || "Cuddalore District (Manually Specified)",
    analysisMode: "DEMO RULE-BASED",
    disasterType,
    severity,
    confidence: 84,
    potentiallyAffectedRange: affectedRange,
    floodDepthIndicator,
    detections,
    observations: [
      `DEMO RULE-BASED INSPECTION (${mediaType.toUpperCase()}): Evaluated against Cuddalore hazard rubric without live vision neural inference.`,
      `Primary hazard classification: ${disasterType} (${severity} severity).`,
      notes ? `Operator note incorporated: ${notes}` : "No manual operator notes supplied; confirm on-ground access prior to dispatch.",
    ],
    recommendedResponse,
  };
}

export function hasWaterIngressNeed(
  incident: Pick<DisasterIncident, "disasterType" | "roadAccessibility" | "floodDepthMeters">
): boolean {
  return (
    incident.disasterType === "Coastal Inundation" ||
    incident.disasterType === "Flood" ||
    incident.disasterType === "Storm Surge" ||
    incident.roadAccessibility === "Submerged" ||
    (incident.floodDepthMeters !== null && incident.floodDepthMeters >= 0.5)
  );
}

export function calculatePriorityScore(
  incident: Pick<
    DisasterIncident,
    | "severity"
    | "affectedPeopleEstimate"
    | "disasterType"
    | "roadAccessibility"
    | "floodDepthMeters"
    | "coastalInundationRisk"
  >
): number {
  const hasWaterAccessNeed = hasWaterIngressNeed(incident);
  const raw =
    (incident.severity === "Critical"
      ? 45
      : incident.severity === "High"
      ? 32
      : incident.severity === "Moderate"
      ? 20
      : 10) +
    Math.min(35, Math.round(incident.affectedPeopleEstimate / 6)) +
    (hasWaterAccessNeed ? 12 : 0) +
    (incident.coastalInundationRisk ? 8 : 0);
  return Math.min(100, raw);
}

export function filterVisionAnalyses(
  analyses: VisionAnalysisRecord[],
  filters: {
    categoryFilter?: DetectionCategory | "All";
    severityFilter?: Severity | "All";
  }
): VisionAnalysisRecord[] {
  const categoryFilter = filters.categoryFilter ?? "All";
  const severityFilter = filters.severityFilter ?? "All";
  return analyses.filter((rec) => {
    if (severityFilter !== "All" && rec.severity !== severityFilter) return false;
    if (categoryFilter !== "All" && !rec.detections.some((d) => d.category === categoryFilter)) {
      return false;
    }
    return true;
  });
}

export function filterDetectionsByCategory(
  detections: DetectionBox[],
  categoryFilter: DetectionCategory | "All"
): DetectionBox[] {
  return detections.filter((d) => categoryFilter === "All" || d.category === categoryFilter);
}

export function executeFiveAgentWorkflow(
  incident: DisasterIncident,
  assets: MapInfrastructureAsset[],
  resources: RescueResource[],
  linkedVision?: VisionAnalysisRecord
): AgentWorkflowRun {
  const nearestShelter = findNearestAssets(incident.lat, incident.lng, assets, ["shelter"], 1)[0];
  const nearestHospital = findNearestAssets(incident.lat, incident.lng, assets, ["hospital"], 1)[0];
  const nearestBlockedRoad = findNearestAssets(incident.lat, incident.lng, assets, ["blocked_road"], 1)[0];
  const nearestTeam = findNearestAssets(incident.lat, incident.lng, assets, ["rescue_team"], 1)[0];

  const hasWaterAccessNeed = hasWaterIngressNeed(incident);

  const requiredTeams = incident.severity === "Critical" ? 2 : 1;
  const requiredBoats = hasWaterAccessNeed ? (incident.severity === "Critical" ? 3 : 1) : 0;
  const requiredAmbulances = incident.severity === "Critical" ? 2 : 1;
  const medicalKitsRequired = Math.max(10, Math.ceil(incident.affectedPeopleEstimate * 0.15));
  const foodWaterPackets = Math.max(40, Math.ceil(incident.affectedPeopleEstimate * 1.1));
  const shelterCapacityNeeded =
    incident.severity === "Critical" || incident.severity === "High"
      ? incident.affectedPeopleEstimate
      : Math.ceil(incident.affectedPeopleEstimate * 0.4);

  const availByCategory = (cat: RescueResource["category"]) =>
    resources
      .filter((r) => r.category === cat && r.status !== "Maintenance")
      .reduce((acc, r) => acc + Math.max(0, r.totalQuantity - r.deployedQuantity), 0);

  const availTeams = availByCategory("Rescue Teams");
  const availBoats = availByCategory("Rescue Boats");
  const availAmbulances = availByCategory("Ambulances");
  const availMedical = availByCategory("Medical Kits");

  const shortages: string[] = [];
  if (availTeams < requiredTeams) shortages.push(`Rescue Teams (need ${requiredTeams}, available ${availTeams})`);
  if (availBoats < requiredBoats) shortages.push(`Rescue Boats (need ${requiredBoats}, available ${availBoats})`);
  if (availAmbulances < requiredAmbulances) shortages.push(`Ambulances (need ${requiredAmbulances}, available ${availAmbulances})`);
  if (availMedical < medicalKitsRequired) shortages.push(`Medical Kits (need ${medicalKitsRequired}, available ${availMedical})`);

  const routeConstraint =
    incident.roadAccessibility === "Blocked" || (nearestBlockedRoad && nearestBlockedRoad.distanceKm < 3.5)
      ? `Avoid ${nearestBlockedRoad ? nearestBlockedRoad.asset.name : "blocked sector"}; use Neyveli–Kurinjipadi inland bypass.`
      : incident.roadAccessibility === "Submerged"
      ? `Primary surface road submerged (${incident.floodDepthMeters ?? "unmeasured"} m); stage land vehicles at dry perimeter and ingress via boat.`
      : `Primary district approach appears passable with caution; verify culvert clearance en route.`;

  const priorityScore = calculatePriorityScore(incident);

  const step1: AgentStepOutput = {
    agentNumber: 1,
    agentName: "Disaster Assessment Agent",
    purpose: "Classifies hazard type, structural damage severity, and affected infrastructure.",
    status: "completed",
    taskLabel: "Hazard Classification & Structural Impact",
    inputSummary: `${incident.title} · ${linkedVision ? `Linked visual record (${linkedVision.detections.length} detections)` : "Field/Georef report"}`,
    outputSummary: `Classified as ${incident.disasterType} at ${incident.severity} severity across ${incident.affectedAreaSqKm.toFixed(2)} km². Building impact: ${incident.buildingDamageLevel}; infrastructure note: ${incident.infrastructureImpact}.`,
    recommendation: `Verify ${incident.buildingDamageLevel.toLowerCase()} structural state and isolate damaged utilities before team entry.`,
    explanationWhy: `Severity was set to ${incident.severity} because ${incident.disasterType} spans ${incident.affectedAreaSqKm.toFixed(2)} km² with ${incident.roadAccessibility.toLowerCase()} road access${incident.floodDepthMeters !== null ? ` and ~${incident.floodDepthMeters} m water depth` : ""}.`,
    confidence: linkedVision ? linkedVision.confidence : 81,
    highlights: [
      `Severity: ${incident.severity}`,
      `Flood depth: ${incident.floodDepthMeters !== null ? `${incident.floodDepthMeters} m` : "Not measured / Unknown"}`,
      `Verification: ${incident.verificationStatus}`,
    ],
    modeLabel: "DEMO RULE-BASED",
  };

  const step2: AgentStepOutput = {
    agentNumber: 2,
    agentName: "Survivor Prioritisation Agent",
    purpose: "Ranks life-safety urgency using exposure, road blockage, and coastal surge indicators.",
    status: "completed",
    taskLabel: "Life-Safety Triage & Urgency Scoring",
    inputSummary: `Potentially affected estimate: ~${incident.affectedPeopleEstimate} · Road: ${incident.roadAccessibility}`,
    outputSummary: `Priority index ${Math.min(100, priorityScore)}/100. Exact survivor counts cannot be confirmed without ground verification; prioritising based on ${incident.coastalInundationRisk ? "coastal surge exposure and " : ""}${incident.roadAccessibility.toLowerCase()} egress constraint.`,
    recommendation:
      incident.severity === "Critical"
        ? "Place at top of dispatch queue for immediate boat/ambulance evacuation triage."
        : "Schedule rapid field verification and assist vulnerable households first.",
    explanationWhy: `Priority score (${Math.min(100, priorityScore)}/100) combines severity weight, estimated exposure (~${incident.affectedPeopleEstimate} residents), and ${hasWaterAccessNeed ? "submerged/flood egress difficulty" : "surface access constraints"} without claiming unverified headcounts.`,
    confidence: incident.verificationStatus === "Approved" ? 86 : 74,
    highlights: [
      `Estimated exposure: ~${incident.affectedPeopleEstimate} people (unconfirmed)`,
      `Life-safety urgency: ${incident.severity === "Critical" ? "Immediate Evacuation Priority" : "Rapid Field Triage"}`,
      `Evidence caveat: Ground headcount required`,
    ],
    modeLabel: "DEMO RULE-BASED",
  };

  const step3: AgentStepOutput = {
    agentNumber: 3,
    agentName: "Geospatial Intelligence Agent",
    purpose: "Finds nearest illustrative shelters, hospitals, and safe bypass routes from GPS-free coordinates.",
    status: "completed",
    taskLabel: "GPS-Free Spatial Proximity & Access Analysis",
    inputSummary: `Manual/GCL Point: ${incident.lat.toFixed(4)}° N, ${incident.lng.toFixed(4)}° E (${incident.groundControlRef})`,
    outputSummary: `Nearest illustrative shelter: ${nearestShelter ? `${nearestShelter.asset.name} (${nearestShelter.distanceKm} km)` : "None in demo set"}. Nearest hospital: ${nearestHospital ? `${nearestHospital.asset.name} (${nearestHospital.distanceKm} km)` : "None"}. ${routeConstraint}`,
    recommendation: routeConstraint,
    explanationWhy: `Distances are calculated via Haversine math from manually georeferenced point (${incident.lat.toFixed(4)}°N, ${incident.lng.toFixed(4)}°E) against Cuddalore District illustrative assets.`,
    confidence: incident.locationConfidence === "High" ? 90 : incident.locationConfidence === "Medium" ? 78 : 65,
    highlights: [
      `Georef method: ${incident.georefSource}`,
      `Nearest shelter: ${nearestShelter ? `${nearestShelter.distanceKm} km` : "N/A"}`,
      `Road status: ${incident.roadAccessibility}`,
    ],
    modeLabel: "DEMO RULE-BASED",
  };

  const step4: AgentStepOutput = {
    agentNumber: 4,
    agentName: "Resource Allocation Agent",
    purpose: "Matches rescue boats, ambulances, teams, and medical kits against available district pools.",
    status: "completed",
    taskLabel: "Inventory Matching & Shortage Audit",
    inputSummary: `Evaluating ${resources.length} district demo inventory pools against mission requirements`,
    outputSummary:
      shortages.length === 0
        ? `All required demo assets available: ${requiredTeams} team(s), ${requiredBoats} boat(s), ${requiredAmbulances} ambulance(s), ${medicalKitsRequired} medical kits, ${foodWaterPackets} ration/water packs.`
        : `Resource shortage flagged: ${shortages.join("; ")}. Recommend mutual-aid reallocation from Virudhachalam/Neyveli staging.`,
    recommendation:
      shortages.length === 0
        ? `Reserve ${requiredTeams} rescue team(s), ${requiredBoats} boat(s), and ${requiredAmbulances} ambulance(s) pending approval.`
        : `Request mutual-aid transfer for ${shortages.join(", ")} before field mobilization.`,
    explanationWhy: `Allocates ${requiredBoats} boats due to ${hasWaterAccessNeed ? "flood/coastal access constraints" : "no water ingress needed"}, ${medicalKitsRequired} medical kits (~15% of exposed population), and ${foodWaterPackets} food/water packs (~1.1x exposure).`,
    confidence: 88,
    highlights: [
      `Teams: ${requiredTeams} req / ${availTeams} avail`,
      `Boats: ${requiredBoats} req / ${availBoats} avail`,
      shortages.length > 0 ? `Shortages: ${shortages.length}` : "Inventory sufficient (DEMO)",
    ],
    modeLabel: "DEMO RULE-BASED",
  };

  const operationalRisks: string[] = [];
  if (incident.roadAccessibility === "Blocked" || incident.roadAccessibility === "Submerged") {
    operationalRisks.push(`Surface access impaired (${incident.roadAccessibility}); verify dry staging boundary before ambulance entry.`);
  }
  if (incident.infrastructureImpact.toLowerCase().includes("pole") || incident.infrastructureImpact.toLowerCase().includes("11kv")) {
    operationalRisks.push("Potential energized downed power lines; require TANGEDCO isolation clearance.");
  }
  if (incident.verificationStatus !== "Approved") {
    operationalRisks.push("Incident record is not yet human-approved; Duty Officer verification required before mobilization.");
  }
  if (shortages.length > 0) {
    operationalRisks.push(`Resource deficit detected: ${shortages.join(", ")}.`);
  }
  if (operationalRisks.length === 0) {
    operationalRisks.push("Weather deterioration or secondary drainage surge during night hours.");
  }

  const estimatedCostInr =
    requiredTeams * 28000 + requiredBoats * 18000 + requiredAmbulances * 12000 + foodWaterPackets * 140;

  const step5: AgentStepOutput = {
    agentNumber: 5,
    agentName: "Mission Planning Agent",
    purpose: "Combines all four upstream agent findings into an actionable, human-approved response plan.",
    status: "completed",
    taskLabel: "Integrated Mission Synthesis & Risk Review",
    inputSummary: "Synthesizing Agents 1–4 outputs for Cuddalore District Control",
    outputSummary: `Prepared draft mission for ${incident.locality} (${incident.taluk}). Staging via ${nearestTeam ? nearestTeam.asset.name : "District HQ Reserve"} with shelter routing to ${nearestShelter ? nearestShelter.asset.name : "nearest elevated school"}. Awaiting mandatory Duty Officer approval.`,
    recommendation: `Review operational risks (${operationalRisks.length}) and click "Approve & Create Rescue Mission" to stage response.`,
    explanationWhy: `Synthesizes hazard severity (${incident.severity}), triage score (${Math.min(100, priorityScore)}/100), nearest shelter (${nearestShelter ? `${nearestShelter.distanceKm} km` : "N/A"}), and resource audit into one human-gated plan.`,
    confidence: 85,
    highlights: [
      `Estimated operational budget: ${formatInr(estimatedCostInr)}`,
      `Key risks identified: ${operationalRisks.length}`,
      "Status: Human Approval Required",
    ],
    modeLabel: "DEMO RULE-BASED",
  };

  const combinedRecommendation =
    `DEMO WORKFLOW RECOMMENDATION (${formatIstDateTime(new Date())}): ` +
    `Prioritise ${incident.locality} (${incident.taluk} Taluk) as ${incident.severity} priority. ` +
    `Deploy ${requiredTeams} rescue team(s)${requiredBoats > 0 ? `, ${requiredBoats} boat(s)` : ""}, and ${requiredAmbulances} ambulance(s) ` +
    `toward ${nearestShelter ? nearestShelter.asset.name : "nearest cyclone shelter"}. ${routeConstraint} ` +
    `Human verification and manual dispatch authorization are strictly required before any field movement.`;

  const explanationSummary = [
    `Priority & Severity: Rated ${incident.severity} (Score ${Math.min(100, priorityScore)}/100) based on ${incident.disasterType}, ${incident.roadAccessibility.toLowerCase()} access, and ~${incident.affectedPeopleEstimate} estimated residents exposed.`,
    `Resource Sizing: ${requiredTeams} rescue team(s), ${requiredBoats} boat(s), and ${requiredAmbulances} ambulance(s) selected because ${hasWaterAccessNeed ? "flooded/submerged access requires watercraft" : "road vehicles can stage near perimeter"}.`,
    `Spatial Routing: Anchored to GPS-free coordinates (${incident.lat.toFixed(4)}°N, ${incident.lng.toFixed(4)}°E via ${incident.georefSource}) with nearest shelter ${nearestShelter ? `${nearestShelter.asset.name} (${nearestShelter.distanceKm} km)` : "on standby"}.`,
  ];

  return {
    id: `run-${Date.now()}`,
    incidentId: incident.id,
    executedAtIso: new Date().toISOString(),
    mode: "DEMO RULE-BASED",
    steps: [step1, step2, step3, step4, step5],
    combinedRecommendation,
    explanationSummary,
    operationalRisks,
    recommendedRoute: routeConstraint,
    suggestedMission: {
      title: `${incident.taluk} Response — ${incident.locality}`,
      incidentId: incident.id,
      locationName: incident.locality,
      taluk: incident.taluk,
      lat: incident.lat,
      lng: incident.lng,
      priority: incident.severity,
      stage: "Pending",
      assignedTeam: nearestTeam ? `${nearestTeam.asset.name}` : "District Reserve Squad (Demo)",
      requiredTeams,
      requiredAmbulances,
      requiredBoats,
      medicalKitsRequired,
      foodWaterPackets,
      shelterCapacityNeeded,
      roadAccessibility: routeConstraint,
      recommendedAction: incident.recommendedAction,
      estimatedCostInr,
      isDemoData: true,
    },
    humanApprovalStatus: "Awaiting Human Approval",
  };
}

export interface GlobalSearchResult {
  id: string;
  kind: "Incident" | "Location" | "Mission" | "Resource" | "Saved Assessment";
  title: string;
  subtitle: string;
  targetModule: ModuleId;
  incidentId?: string;
}

export function getGlobalSearchResults(
  query: string,
  data: {
    incidents: DisasterIncident[];
    missions: RescueMission[];
    resources: RescueResource[];
    savedAssessments: SavedAssessment[];
  }
): GlobalSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: GlobalSearchResult[] = [];

  for (const inc of data.incidents) {
    if (
      inc.title.toLowerCase().includes(q) ||
      inc.locality.toLowerCase().includes(q) ||
      inc.taluk.toLowerCase().includes(q) ||
      inc.disasterType.toLowerCase().includes(q)
    ) {
      results.push({
        id: `gs-inc-${inc.id}`,
        kind: "Incident",
        title: inc.title,
        subtitle: `${inc.taluk} · ${inc.severity} · ${inc.disasterType}`,
        targetModule: "incidents",
        incidentId: inc.id,
      });
    }
  }

  for (const hub of CUDDALORE_HUBS) {
    if (hub.name.toLowerCase().includes(q) || hub.tamilName.includes(q)) {
      results.push({
        id: `gs-hub-${hub.id}`,
        kind: "Location",
        title: `${hub.name} (${hub.tamilName})`,
        subtitle: `Cuddalore Taluk Hub · Risk ${hub.riskScore}/100 · ${hub.rainfallMm24h} mm rain`,
        targetModule: "map",
      });
    }
  }

  for (const m of data.missions) {
    if (
      m.title.toLowerCase().includes(q) ||
      m.code.toLowerCase().includes(q) ||
      m.taluk.toLowerCase().includes(q) ||
      m.assignedTeam.toLowerCase().includes(q)
    ) {
      results.push({
        id: `gs-mis-${m.id}`,
        kind: "Mission",
        title: `${m.code}: ${m.title}`,
        subtitle: `${m.stage} · ${m.priority} · ${m.assignedTeam}`,
        targetModule: "missions",
        incidentId: m.incidentId,
      });
    }
  }

  for (const r of data.resources) {
    if (
      r.name.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q)
    ) {
      results.push({
        id: `gs-res-${r.id}`,
        kind: "Resource",
        title: r.name,
        subtitle: `${r.totalQuantity - r.deployedQuantity} remaining · ${r.location}`,
        targetModule: "resources",
      });
    }
  }

  for (const s of data.savedAssessments) {
    if (
      s.title.toLowerCase().includes(q) ||
      s.locality.toLowerCase().includes(q) ||
      s.taluk.toLowerCase().includes(q)
    ) {
      results.push({
        id: `gs-sav-${s.id}`,
        kind: "Saved Assessment",
        title: s.title,
        subtitle: `${s.taluk} · ${s.severity} · ${formatIstDateTime(s.savedAtIso)}`,
        targetModule: "saved",
        incidentId: s.incidentId,
      });
    }
  }

  return results.slice(0, 12);
}

export interface NextStepRecommendation {
  id: string;
  title: string;
  description: string;
  actionLabel: string;
  targetModule: ModuleId;
  urgency: "high" | "normal";
}

export function getNextStepRecommendations(params: {
  incidents: DisasterIncident[];
  missions: RescueMission[];
  resources: RescueResource[];
  savedAssessments: SavedAssessment[];
}): NextStepRecommendation[] {
  const { incidents, missions, resources, savedAssessments } = params;
  const recs: NextStepRecommendation[] = [];

  const pendingMissions = missions.filter((m) => !m.humanApproved);
  if (pendingMissions.length > 0) {
    recs.push({
      id: "next-approve-mission",
      title: `Review ${pendingMissions.length} pending rescue mission${pendingMissions.length > 1 ? "s" : ""}`,
      description: `${pendingMissions[0].code} (${pendingMissions[0].taluk}) is waiting for human approval before staging.`,
      actionLabel: "Review Missions",
      targetModule: "missions",
      urgency: "high",
    });
  }

  const unverified = incidents.filter((i) => i.verificationStatus === "Unverified");
  if (unverified.length > 0) {
    recs.push({
      id: "next-verify-damage",
      title: `Verify ${unverified.length} unverified incident assessment${unverified.length > 1 ? "s" : ""}`,
      description: `${unverified[0].locality} needs Duty Officer review in Damage Assessment.`,
      actionLabel: "Verify Damage",
      targetModule: "damage",
      urgency: "high",
    });
  }

  const tightPools = resources.filter(
    (r) => r.totalQuantity > 0 && (r.totalQuantity - r.deployedQuantity) / r.totalQuantity <= 0.5
  );
  if (tightPools.length > 0) {
    recs.push({
      id: "next-check-resources",
      title: `Check ${tightPools.length} heavily deployed resource pool${tightPools.length > 1 ? "s" : ""}`,
      description: `${tightPools[0].name} has ${tightPools[0].totalQuantity - tightPools[0].deployedQuantity} remaining.`,
      actionLabel: "Manage Resources",
      targetModule: "resources",
      urgency: "normal",
    });
  }

  recs.push({
    id: "next-guided-workflow",
    title: "Run a new 7-step guided disaster assessment",
    description: `Upload field media, pick a Cuddalore location without GPS, and review 5-agent advice (${savedAssessments.length} saved).`,
    actionLabel: "Start Guided Assessment",
    targetModule: "quickstart",
    urgency: "normal",
  });

  return recs.slice(0, 3);
}

export function buildIncidentsCsv(incidents: DisasterIncident[]): string {
  const headers = [
    "ID",
    "Title",
    "Taluk",
    "Locality",
    "Latitude",
    "Longitude",
    "DisasterType",
    "Severity",
    "AffectedPeopleEstimate",
    "AffectedAreaSqKm",
    "FloodDepthMeters",
    "RoadAccessibility",
    "BuildingDamage",
    "GeorefSource",
    "GroundControlRef",
    "LocationConfidence",
    "VerificationStatus",
    "TimestampIST",
    "DataClassification",
  ];

  const rows = incidents.map((inc) =>
    [
      inc.id,
      inc.title,
      inc.taluk,
      inc.locality,
      inc.lat.toFixed(5),
      inc.lng.toFixed(5),
      inc.disasterType,
      inc.severity,
      inc.affectedPeopleEstimate,
      inc.affectedAreaSqKm.toFixed(2),
      inc.floodDepthMeters ?? "Unknown",
      inc.roadAccessibility,
      inc.buildingDamageLevel,
      inc.georefSource,
      inc.groundControlRef,
      inc.locationConfidence,
      inc.verificationStatus,
      formatIstDateTime(inc.timestampIso),
      inc.isDemoData ? "DEMO DATA" : "USER ENTRY",
    ]
      .map(sanitizeCsvFormulaCell)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}

export function buildIncidentsGeoJson(incidents: DisasterIncident[]): string {
  const fc = {
    type: "FeatureCollection",
    name: "RESQ-AI_Cuddalore_District_Incidents_DEMO",
    metadata: {
      district: "Cuddalore, Tamil Nadu, India",
      coordinateSystem: "WGS84 (Manual / Ground-Control Georeferenced, GPS-Free)",
      generatedAtIst: formatIstDateTime(new Date()),
      disclaimer: "Demonstration and operator-entered records; not live official telemetry.",
    },
    features: incidents.map((inc) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [Number(inc.lng.toFixed(6)), Number(inc.lat.toFixed(6))],
      },
      properties: {
        id: inc.id,
        title: inc.title,
        taluk: inc.taluk,
        locality: inc.locality,
        disasterType: inc.disasterType,
        severity: inc.severity,
        affectedPeopleEstimate: inc.affectedPeopleEstimate,
        affectedAreaSqKm: inc.affectedAreaSqKm,
        floodDepthMeters: inc.floodDepthMeters,
        roadAccessibility: inc.roadAccessibility,
        georefSource: inc.georefSource,
        groundControlRef: inc.groundControlRef,
        locationConfidence: inc.locationConfidence,
        verificationStatus: inc.verificationStatus,
        timestampIst: formatIstDateTime(inc.timestampIso),
        isDemoData: inc.isDemoData,
      },
    })),
  };

  return JSON.stringify(fc, null, 2);
}
