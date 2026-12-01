import { describe, expect, it } from "vitest";
import {
  SEED_INCIDENTS,
  SEED_INFRASTRUCTURE,
  SEED_MISSIONS,
  SEED_RESOURCES,
  SEED_VISION_ANALYSES,
} from "../data/cuddaloreSeed";
import { formatIstDate, formatIstTime } from "./localization";
import {
  buildIncidentsCsv,
  buildIncidentsGeoJson,
  calculateDistanceKm,
  calculatePriorityScore,
  executeFiveAgentWorkflow,
  filterDetectionsByCategory,
  filterVisionAnalyses,
  getGlobalSearchResults,
  getNextStepRecommendations,
  runDeterministicVisionAnalysis,
  validateCuddaloreCoordinates,
} from "./resqEngine";

describe("coordinate validation & spatial distance", () => {
  it("accepts valid Cuddalore locations and flags out-of-district coordinates", () => {
    const inside = validateCuddaloreCoordinates(11.748, 79.7714);
    expect(inside.valid).toBe(true);
    expect(inside.withinDistrict).toBe(true);

    const chennai = validateCuddaloreCoordinates(13.0827, 80.2707);
    expect(chennai.valid).toBe(true);
    expect(chennai.withinDistrict).toBe(false);

    const invalid = validateCuddaloreCoordinates(99, 200);
    expect(invalid.valid).toBe(false);
  });

  it("computes realistic Cuddalore to Chidambaram distance", () => {
    const km = calculateDistanceKm(11.748, 79.7714, 11.3992, 79.6935);
    expect(km).toBeGreaterThan(35);
    expect(km).toBeLessThan(44);
  });
});

describe("calculatePriorityScore", () => {
  it("computes severity weights, exposure cap, water ingress, and coastal bonuses", () => {
    // Low severity, 0 affected, no water ingress, no coastal risk => 10
    expect(
      calculatePriorityScore({
        severity: "Low",
        affectedPeopleEstimate: 0,
        disasterType: "Cyclone",
        roadAccessibility: "Clear",
        floodDepthMeters: null,
        coastalInundationRisk: false,
      })
    ).toBe(10);

    // Moderate (20) + round(60/6)=10 + no water (0) + no coastal (0) => 30
    expect(
      calculatePriorityScore({
        severity: "Moderate",
        affectedPeopleEstimate: 60,
        disasterType: "Heavy Rainfall",
        roadAccessibility: "Partially Blocked",
        floodDepthMeters: 0.2,
        coastalInundationRisk: false,
      })
    ).toBe(30);

    // High (32) + round(120/6)=20 + flood depth >= 0.5 (+12) + no coastal (0) => 64
    expect(
      calculatePriorityScore({
        severity: "High",
        affectedPeopleEstimate: 120,
        disasterType: "Infrastructure Damage",
        roadAccessibility: "Partially Blocked",
        floodDepthMeters: 0.5,
        coastalInundationRisk: false,
      })
    ).toBe(64);
  });

  it("caps exposure bonus at 35 and clamps final score at 100", () => {
    // Critical (45) + min(35, round(600/6)=100 -> 35) + water (+12) + coastal (+8) = 100
    expect(
      calculatePriorityScore({
        severity: "Critical",
        affectedPeopleEstimate: 600,
        disasterType: "Coastal Inundation",
        roadAccessibility: "Submerged",
        floodDepthMeters: 1.4,
        coastalInundationRisk: true,
      })
    ).toBe(100);

    // Critical (45) + round(600/6)->35 + no water (0) + no coastal (0) = 80
    expect(
      calculatePriorityScore({
        severity: "Critical",
        affectedPeopleEstimate: 600,
        disasterType: "Cyclone",
        roadAccessibility: "Blocked",
        floodDepthMeters: 0.1,
        coastalInundationRisk: false,
      })
    ).toBe(80);
  });
});

describe("GeoJSON and CSV exports", () => {
  it("produces valid GeoJSON FeatureCollection with [lng, lat] geometry and required properties", () => {
    const raw = buildIncidentsGeoJson(SEED_INCIDENTS);
    const geojson = JSON.parse(raw);

    expect(geojson.type).toBe("FeatureCollection");
    expect(geojson.features).toHaveLength(SEED_INCIDENTS.length);

    const first = geojson.features[0];
    const source = SEED_INCIDENTS[0];
    expect(first.type).toBe("Feature");
    expect(first.geometry.type).toBe("Point");
    expect(first.geometry.coordinates).toEqual([
      Number(source.lng.toFixed(6)),
      Number(source.lat.toFixed(6)),
    ]);
    expect(first.properties).toMatchObject({
      id: source.id,
      title: source.title,
      taluk: source.taluk,
      locality: source.locality,
      disasterType: source.disasterType,
      severity: source.severity,
      georefSource: source.georefSource,
      groundControlRef: source.groundControlRef,
      isDemoData: source.isDemoData,
    });
  });

  it("produces valid CSV headers, rows, and escapes commas and quotes", () => {
    const csv = buildIncidentsCsv(SEED_INCIDENTS);
    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(SEED_INCIDENTS.length + 1);
    expect(lines[0]).toBe(
      "ID,Title,Taluk,Locality,Latitude,Longitude,DisasterType,Severity,AffectedPeopleEstimate,AffectedAreaSqKm,FloodDepthMeters,RoadAccessibility,BuildingDamage,GeorefSource,GroundControlRef,LocationConfidence,VerificationStatus,TimestampIST,DataClassification"
    );

    const quotedIncident = {
      ...SEED_INCIDENTS[0],
      title: 'Coastal Surge, "Sector B"',
      locality: "Silver Beach, North",
    };
    const escapedCsv = buildIncidentsCsv([quotedIncident]);
    expect(escapedCsv).toContain('"Coastal Surge, ""Sector B"""');
    expect(escapedCsv).toContain('"Silver Beach, North"');
  });
});

describe("detection & vision filter logic", () => {
  it("filters vision analyses by severity and detection category", () => {
    const all = filterVisionAnalyses(SEED_VISION_ANALYSES, {
      categoryFilter: "All",
      severityFilter: "All",
    });
    expect(all).toHaveLength(SEED_VISION_ANALYSES.length);

    const critical = filterVisionAnalyses(SEED_VISION_ANALYSES, {
      severityFilter: "Critical",
    });
    expect(critical.length).toBeGreaterThan(0);
    expect(critical.every((r) => r.severity === "Critical")).toBe(true);

    const blockedRoads = filterVisionAnalyses(SEED_VISION_ANALYSES, {
      categoryFilter: "blocked_road",
    });
    expect(blockedRoads.length).toBeGreaterThan(0);
    expect(
      blockedRoads.every((r) => r.detections.some((d) => d.category === "blocked_road"))
    ).toBe(true);

    const combinedEmpty = filterVisionAnalyses(SEED_VISION_ANALYSES, {
      categoryFilter: "blocked_road",
      severityFilter: "Low",
    });
    expect(combinedEmpty).toHaveLength(0);
  });

  it("filters individual bounding-box detections by category", () => {
    const detections = SEED_VISION_ANALYSES[0].detections;
    const all = filterDetectionsByCategory(detections, "All");
    expect(all).toHaveLength(detections.length);

    const targetCategory = detections[0].category;
    const matched = filterDetectionsByCategory(detections, targetCategory);
    expect(matched.length).toBeGreaterThan(0);
    expect(matched.every((d) => d.category === targetCategory)).toBe(true);
  });
});

describe("five-agent workflow pipeline", () => {
  it("executes Agents 1 through 5 in order and forwards upstream findings into Agent 5 and mission plan", () => {
    const incident = SEED_INCIDENTS[0];
    const linkedVision = SEED_VISION_ANALYSES.find(
      (v) => v.id === incident.visionAnalysisId || v.linkedIncidentId === incident.id
    );
    const emptyBoats = SEED_RESOURCES.map((r) =>
      r.category === "Rescue Boats" ? { ...r, deployedQuantity: r.totalQuantity } : r
    );

    const run = executeFiveAgentWorkflow(
      incident,
      SEED_INFRASTRUCTURE,
      emptyBoats,
      linkedVision
    );

    expect(run.steps).toHaveLength(5);
    expect(run.steps.map((s) => s.agentNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(run.steps.map((s) => s.agentName)).toEqual([
      "Disaster Assessment Agent",
      "Survivor Prioritisation Agent",
      "Geospatial Intelligence Agent",
      "Resource Allocation Agent",
      "Mission Planning Agent",
    ]);
    expect(
      run.steps.every(
        (s) =>
          s.status === "completed" &&
          s.purpose.length > 10 &&
          s.explanationWhy.length > 10 &&
          s.recommendation.length > 10
      )
    ).toBe(true);

    // Agent 1 passes linked vision detections forward
    if (linkedVision) {
      expect(run.steps[0].inputSummary).toContain(
        `${linkedVision.detections.length} detections`
      );
    }
    // Agent 2 passes calculated priority score forward
    const expectedScore = calculatePriorityScore(incident);
    expect(run.steps[1].outputSummary).toContain(`${expectedScore}/100`);

    // Agent 4 detects boat deficit and records operational risk
    expect(run.steps[3].outputSummary).toContain("shortage");
    expect(run.operationalRisks.some((r) => r.includes("deficit"))).toBe(true);

    // Agent 5 synthesizes Agents 1-4 into combined recommendation & suggestedMission
    expect(run.steps[4].explanationWhy).toContain(incident.severity);
    expect(run.steps[4].explanationWhy).toContain(`${expectedScore}/100`);
    expect(run.steps[4].highlights.some((h) => h.includes(`Key risks identified: ${run.operationalRisks.length}`))).toBe(true);
    expect(run.explanationSummary.length).toBeGreaterThanOrEqual(3);
    expect(run.combinedRecommendation).toContain(incident.locality);
    expect(run.suggestedMission.incidentId).toBe(incident.id);
    expect(run.suggestedMission.requiredBoats).toBeGreaterThan(0);
    expect(run.humanApprovalStatus).toBe("Awaiting Human Approval");
  });
});

describe("search, recommendations, deterministic vision, and IST formatting", () => {
  it("finds matching incidents, hubs, missions, and resources in global search", () => {
    const results = getGlobalSearchResults("Panruti", {
      incidents: SEED_INCIDENTS,
      missions: SEED_MISSIONS,
      resources: SEED_RESOURCES,
      savedAssessments: [],
    });
    expect(results.some((r) => r.kind === "Incident")).toBe(true);
    expect(results.some((r) => r.kind === "Location")).toBe(true);
    expect(results.some((r) => r.kind === "Mission")).toBe(true);
    expect(results.some((r) => r.kind === "Resource")).toBe(true);
  });

  it("prioritizes unapproved missions and unverified incidents", () => {
    const recs = getNextStepRecommendations({
      incidents: SEED_INCIDENTS,
      missions: SEED_MISSIONS,
      resources: SEED_RESOURCES,
      savedAssessments: [],
    });
    expect(recs.length).toBeGreaterThanOrEqual(2);
    expect(recs[0].urgency).toBe("high");
  });

  it("classifies road keywords transparently in deterministic vision analysis", () => {
    const road = runDeterministicVisionAnalysis(
      "panruti_road.jpg",
      "image",
      "/img.jpg",
      "Panruti Highway"
    );
    expect(road.analysisMode).toBe("DEMO RULE-BASED");
    expect(road.disasterType).toBe("Infrastructure Damage");
    expect(road.detections.some((d) => d.category === "blocked_road")).toBe(true);
  });

  it("formats IST dates as DD-MM-YYYY and 24-hour time", () => {
    const sample = "2026-11-30T19:40:00+05:30";
    expect(formatIstDate(sample)).toBe("30-11-2026");
    expect(formatIstTime(sample)).toBe("19:40");
  });
});
