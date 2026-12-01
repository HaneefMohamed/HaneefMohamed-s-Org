import { jsPDF } from "jspdf";
import {
  AgentWorkflowRun,
  DisasterIncident,
  RescueMission,
  RescueResource,
  VisionAnalysisRecord,
} from "../types/resq";
import { formatInr, formatIstDateTime } from "./localization";

export function exportIncidentPdfReport(params: {
  incident: DisasterIncident;
  mission?: RescueMission;
  vision?: VisionAnalysisRecord;
  agentRun?: AgentWorkflowRun;
  resources: RescueResource[];
}) {
  const { incident, mission, vision, agentRun, resources } = params;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 44;
  let y = 48;
  const maxWidth = 507;

  const addLine = (text: string, size = 10, bold = false, color: [number, number, number] = [30, 41, 59]) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of lines) {
      if (y > 780) {
        doc.addPage();
        y = 48;
      }
      doc.text(line, margin, y);
      y += size + 5;
    }
  };

  const addSpacer = (pts = 10) => {
    y += pts;
  };

  addLine("RESQ-AI — DISASTER INTELLIGENCE & EMERGENCY RESPONSE REPORT", 14, true, [7, 17, 31]);
  addLine("Jurisdiction: Cuddalore District, Tamil Nadu, India", 10, false, [71, 85, 105]);
  addLine(`Generated: ${formatIstDateTime(new Date())} | Notice: ${incident.isDemoData ? "DEMO DATA" : "OPERATOR RECORD"}`, 9, false, [180, 83, 9]);
  addSpacer(12);

  addLine("1. INCIDENT SUMMARY & GEOREFERENCING (GPS-FREE)", 11, true, [8, 145, 178]);
  addLine(`Incident ID: ${incident.id} — ${incident.title}`, 10, true);
  addLine(`Location: ${incident.locality}, ${incident.taluk} Taluk, Cuddalore District`);
  addLine(`Coordinates: ${incident.lat.toFixed(5)}° N, ${incident.lng.toFixed(5)}° E (Source: ${incident.georefSource})`);
  addLine(`Ground-Control Reference: ${incident.groundControlRef} · Location Confidence: ${incident.locationConfidence}`);
  addLine(`Disaster Type: ${incident.disasterType} · Severity: ${incident.severity} · Verification: ${incident.verificationStatus}`);
  addLine(`Potentially Affected Estimate: ~${incident.affectedPeopleEstimate} people · Area: ${incident.affectedAreaSqKm.toFixed(2)} km²`);
  addLine(`Flood Depth Indicator: ${incident.floodDepthMeters !== null ? `${incident.floodDepthMeters} m` : "Not measured / Unknown"}`);
  addLine(`Road Accessibility: ${incident.roadAccessibility} · Building Damage: ${incident.buildingDamageLevel}`);
  addLine(`Recommended Action: ${incident.recommendedAction}`);
  addSpacer(10);

  if (vision) {
    addLine("2. AI IMAGE / VIDEO ANALYSIS EVIDENCE", 11, true, [8, 145, 178]);
    addLine(`Media File: ${vision.mediaName} · Analysis Mode: ${vision.analysisMode} · Confidence: ${vision.confidence}%`);
    addLine(`Detections (${vision.detections.length}): ${vision.detections.map((d) => `${d.label} (${d.confidence}%)`).join(", ")}`);
    addLine(`Observations: ${vision.observations.join(" ")}`);
    addSpacer(10);
  }

  if (agentRun) {
    addLine("3. FIVE-AGENT AI WORKFLOW RECOMMENDATIONS", 11, true, [8, 145, 178]);
    addLine(`Execution Mode: ${agentRun.mode} · Approval Status: ${agentRun.humanApprovalStatus}`);
    for (const step of agentRun.steps) {
      addLine(`Agent ${step.agentNumber} (${step.agentName}): ${step.outputSummary}`, 9.5);
    }
    addLine(`Combined Recommendation: ${agentRun.combinedRecommendation}`, 9.5, true);
    addSpacer(10);
  }

  if (mission) {
    addLine("4. RESCUE MISSION STATUS & RESOURCE ALLOCATION", 11, true, [8, 145, 178]);
    addLine(`Mission ${mission.code}: ${mission.title} · Stage: ${mission.stage} · Priority: ${mission.priority}`);
    addLine(`Assigned Team: ${mission.assignedTeam} · Human Approved: ${mission.humanApproved ? "Yes" : "No (Pending)"}`);
    addLine(
      `Requirements: ${mission.requiredTeams} teams, ${mission.requiredAmbulances} ambulances, ${mission.requiredBoats} boats, ` +
        `${mission.medicalKitsRequired} medical kits, ${mission.foodWaterPackets} ration/water packs · Est. Budget: ${formatInr(mission.estimatedCostInr)}`
    );
    addSpacer(10);
  }

  addLine("5. DISTRICT RESOURCE SNAPSHOT (DEMO INVENTORY)", 11, true, [8, 145, 178]);
  for (const res of resources.slice(0, 6)) {
    const rem = Math.max(0, res.totalQuantity - res.deployedQuantity);
    addLine(`• ${res.category}: ${rem} remaining / ${res.totalQuantity} total (${res.location}) — ${res.status}`, 9);
  }

  addSpacer(14);
  addLine(
    "DISCLAIMER: Coordinates are manually selected or referenced to ground-control landmarks (no device GPS/GPRS tracking). " +
      "Demonstration outputs require human Duty Officer verification before real emergency action.",
    8.5,
    false,
    [100, 116, 139]
  );

  doc.save(`RESQ-AI_${incident.id}_Cuddalore_Report.pdf`);
}
