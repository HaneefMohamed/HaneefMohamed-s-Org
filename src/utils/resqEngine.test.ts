import test from "node:test";
import assert from "node:assert/strict";
import {
  buildIncidentsCsv,
  buildIncidentsGeoJson,
  calculateDistanceKm,
  executeFiveAgentWorkflow,
  getGlobalSearchResults,
  getNextStepRecommendations,
  runDeterministicVisionAnalysis,
  validateCuddaloreCoordinates,
} from "./resqEngine";
import { SEED_INCIDENTS, SEED_INFRASTRUCTURE, SEED_MISSIONS, SEED_RESOURCES } from "../data/cuddaloreSeed";
import { formatIstDate, formatIstTime } from "./localization";

test("validateCuddaloreCoordinates accepts valid Cuddalore locations and flags out-of-district coordinates", () => {
  const inside = validateCuddaloreCoordinates(11.748, 79.7714);
  assert.equal(inside.valid, true);
  assert.equal(inside.withinDistrict, true);

  const chennai = validateCuddaloreCoordinates(13.0827, 80.2707);
  assert.equal(chennai.valid, true);
  assert.equal(chennai.withinDistrict, false);

  const invalid = validateCuddaloreCoordinates(99, 200);
  assert.equal(invalid.valid, false);
});

test("calculateDistanceKm computes realistic Cuddalore to Chidambaram distance", () => {
  const km = calculateDistanceKm(11.748, 79.7714, 11.3992, 79.6935);
  assert.ok(km > 35 && km < 44, `Expected ~39-40 km, got ${km}`);
});

test("executeFiveAgentWorkflow produces 5 ordered agents with explanations and detects shortages", () => {
  const incident = SEED_INCIDENTS[0];
  const emptyBoats = SEED_RESOURCES.map((r) =>
    r.category === "Rescue Boats" ? { ...r, deployedQuantity: r.totalQuantity } : r
  );

  const run = executeFiveAgentWorkflow(incident, SEED_INFRASTRUCTURE, emptyBoats);
  assert.equal(run.steps.length, 5);
  assert.deepEqual(
    run.steps.map((s) => s.agentNumber),
    [1, 2, 3, 4, 5]
  );
  assert.ok(run.steps.every((s) => s.purpose.length > 10 && s.explanationWhy.length > 10 && s.recommendation.length > 10));
  assert.ok(run.explanationSummary.length >= 3);
  assert.equal(run.humanApprovalStatus, "Awaiting Human Approval");
  assert.ok(run.steps[3].outputSummary.includes("shortage") || run.operationalRisks.some((r) => r.includes("deficit")));
});

test("getGlobalSearchResults finds matching incidents, hubs, missions, and resources", () => {
  const results = getGlobalSearchResults("Panruti", {
    incidents: SEED_INCIDENTS,
    missions: SEED_MISSIONS,
    resources: SEED_RESOURCES,
    savedAssessments: [],
  });
  assert.ok(results.some((r) => r.kind === "Incident"));
  assert.ok(results.some((r) => r.kind === "Location"));
  assert.ok(results.some((r) => r.kind === "Mission"));
  assert.ok(results.some((r) => r.kind === "Resource"));
});

test("getNextStepRecommendations prioritizes unapproved missions and unverified incidents", () => {
  const recs = getNextStepRecommendations({
    incidents: SEED_INCIDENTS,
    missions: SEED_MISSIONS,
    resources: SEED_RESOURCES,
    savedAssessments: [],
  });
  assert.ok(recs.length >= 2);
  assert.equal(recs[0].urgency, "high");
});

test("runDeterministicVisionAnalysis classifies coastal and road keywords transparently", () => {
  const road = runDeterministicVisionAnalysis("panruti_road.jpg", "image", "/img.jpg", "Panruti Highway");
  assert.equal(road.analysisMode, "DEMO RULE-BASED");
  assert.equal(road.disasterType, "Infrastructure Damage");
  assert.ok(road.detections.some((d) => d.category === "blocked_road"));
});

test("buildIncidentsCsv and buildIncidentsGeoJson produce valid exports", () => {
  const csv = buildIncidentsCsv(SEED_INCIDENTS);
  const lines = csv.trim().split("\n");
  assert.equal(lines.length, SEED_INCIDENTS.length + 1);
  assert.ok(lines[0].includes("GroundControlRef"));

  const geojson = JSON.parse(buildIncidentsGeoJson(SEED_INCIDENTS));
  assert.equal(geojson.type, "FeatureCollection");
  assert.equal(geojson.features.length, SEED_INCIDENTS.length);
  assert.equal(geojson.features[0].geometry.type, "Point");
});

test("IST date and 24-hour time formatting matches DD-MM-YYYY and 24h", () => {
  const sample = "2026-11-30T19:40:00+05:30";
  assert.equal(formatIstDate(sample), "30-11-2026");
  assert.equal(formatIstTime(sample), "19:40");
});
