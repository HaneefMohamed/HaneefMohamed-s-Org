import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import {
  SEED_BULLETINS,
  SEED_INCIDENTS,
  SEED_MISSIONS,
  SEED_NOTIFICATIONS,
  SEED_RESOURCES,
  SEED_VISION_ANALYSES,
} from "../data/cuddaloreSeed";
import { SavedAssessment } from "../types/resq";
import { executeFiveAgentWorkflow } from "../utils/resqEngine";
import { AgentsView } from "./AgentsView";
import { CuddaloreMap } from "./CuddaloreMap";
import { DamageAssessmentView } from "./DamageAssessmentView";
import { DashboardView } from "./DashboardView";
import { GeorefView } from "./GeorefView";
import { GuidedAssessmentView } from "./GuidedAssessmentView";
import { HelpCentreView } from "./HelpCentreView";
import { IncidentManagerView } from "./IncidentManagerView";
import { MissionPlannerView } from "./MissionPlannerView";
import { MonitoringView } from "./MonitoringView";
import { ReportsView } from "./ReportsView";
import { ResourcesView } from "./ResourcesView";
import { SavedAssessmentsView } from "./SavedAssessmentsView";
import { SettingsView } from "./SettingsView";
import { VisionAnalysisView } from "./VisionAnalysisView";
import { ErrorBoundary } from "./ErrorBoundary";

const SAMPLE_SAVED_ASSESSMENTS: SavedAssessment[] = [
  {
    id: "sav-test-1",
    title: "Devanampattinam Coastal Flood Assessment (Demo Snapshot)",
    incidentId: SEED_INCIDENTS[0].id,
    locality: SEED_INCIDENTS[0].locality,
    taluk: SEED_INCIDENTS[0].taluk,
    disasterType: SEED_INCIDENTS[0].disasterType,
    severity: SEED_INCIDENTS[0].severity,
    lat: SEED_INCIDENTS[0].lat,
    lng: SEED_INCIDENTS[0].lng,
    savedAtIso: "2026-11-30T19:48:00+05:30",
    summary: "DEMO DATA: Saved snapshot for RTL verification.",
    visionRecordId: SEED_VISION_ANALYSES[0].id,
    isDemoData: true,
  },
];

describe("RESQ-AI main pages render cleanly", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ configured: false }),
      }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders App shell with skip-to-content link and command header", async () => {
    render(<App />);
    expect(screen.getByText(/Skip to content/i)).toBeInTheDocument();
    expect(screen.getAllByText(/RESQ-AI/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/START NEW ASSESSMENT/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith("/api/ai/status");
    });
  });

  it("renders DashboardView with KPI summary and guidance", () => {
    render(
      <DashboardView
        lang="en"
        incidents={SEED_INCIDENTS}
        missions={SEED_MISSIONS}
        resources={SEED_RESOURCES}
        visionAnalyses={SEED_VISION_ANALYSES}
        savedAssessments={SAMPLE_SAVED_ASSESSMENTS}
        notifications={SEED_NOTIFICATIONS}
        latestAgentRun={null}
        aiConfigured={false}
        isOffline={false}
        onNavigateModule={vi.fn()}
        onFocusIncidentOnMap={vi.fn()}
        onSelectIncidentForAgents={vi.fn()}
      />
    );
    expect(screen.getByText(/START NEW ASSESSMENT/i)).toBeInTheDocument();
    expect(screen.getByText(/What Should I Do Next\?/i)).toBeInTheDocument();
  });

  it("renders CuddaloreMap with SAR vs Optical toggle and multi-temporal flood slider", () => {
    render(
      <CuddaloreMap
        incidents={SEED_INCIDENTS}
        lang="en"
        isOffline={true}
        onSendToAgents={vi.fn()}
        onNavigateModule={vi.fn()}
      />
    );
    expect(
      screen.getByText(/Cuddalore District Geospatial Intelligence/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Switch to OSM Tile Map/i)
    ).toBeInTheDocument();

    const sarBtn = screen.getByRole("button", {
      name: /Toggle between Optical RGB and SAR floodwater radar layer/i,
    });
    fireEvent.click(sarBtn);
    expect(
      screen.getByText(/SAR penetrates monsoon cloud cover/i)
    ).toBeInTheDocument();

    const slider = screen.getByLabelText(
      /Multi-temporal before and after flood inundation slider/i
    );
    fireEvent.change(slider, { target: { value: "20" } });
    expect(screen.getByText(/Before Event \(Dry Baseline\)/i)).toBeInTheDocument();
  });

  it("renders VisionAnalysisView with filters and simulated Jetson Edge Deployment presets", () => {
    render(
      <VisionAnalysisView
        lang="en"
        analyses={SEED_VISION_ANALYSES}
        aiConfigured={false}
        isOffline={true}
        onAddAnalysis={vi.fn()}
        onSendToGeoref={vi.fn()}
        onNavigateModule={vi.fn()}
      />
    );
    expect(
      screen.getByText(/AI Image & Video Disaster Intelligence/i)
    ).toBeInTheDocument();

    const selects = screen.getAllByRole("combobox");
    // Filter by Blocked Roads category
    fireEvent.change(selects[0], { target: { value: "blocked_road" } });
    expect(screen.getAllByText(/Panruti/i).length).toBeGreaterThan(0);

    expect(screen.getByText(/Edge Deployment Pipeline/i)).toBeInTheDocument();
    const lowPowerTab = screen.getByRole("tab", { name: /10W Battery Field Mode/i });
    fireEvent.click(lowPowerTab);
    expect(lowPowerTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(/12\.8 FPS/i)).toBeInTheDocument();
  });

  it("renders DamageAssessmentView", () => {
    render(
      <DamageAssessmentView
        lang="en"
        incidents={SEED_INCIDENTS}
        onUpdateVerification={vi.fn()}
        onSendToAgents={vi.fn()}
      />
    );
    expect(screen.getByText(/Damage Assessment Engine/i)).toBeInTheDocument();
  });

  it("renders GeorefView with Pinhole Camera Projection Calculator", () => {
    render(
      <GeorefView
        onSaveIncident={vi.fn()}
        onNavigateToMap={vi.fn()}
      />
    );
    expect(
      screen.getByText(/Manual & Ground-Control Incident Georeferencing/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/GPS-Free Camera Projection Calculator/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Compute Ground Projection/i }));
    expect(screen.getByText(/Projected WGS84:/i)).toBeInTheDocument();
  });

  it("renders AgentsView and runs the 5-agent pipeline in order", async () => {
    const onWorkflowComplete = vi.fn();
    render(
      <AgentsView
        lang="en"
        incidents={SEED_INCIDENTS}
        resources={SEED_RESOURCES}
        visionAnalyses={SEED_VISION_ANALYSES}
        selectedIncidentId={SEED_INCIDENTS[0].id}
        onSelectIncidentId={vi.fn()}
        aiConfigured={false}
        isOffline={true}
        latestRun={null}
        onWorkflowComplete={onWorkflowComplete}
        onApproveCreateMission={vi.fn((run) => ({
          ...run.suggestedMission,
          id: "mis-created",
          code: "CUD-OP-99",
          createdAtIso: "2026-11-30T20:00:00+05:30",
          humanApproved: true,
        }))}
        onSaveAssessment={vi.fn()}
        onNavigateMissions={vi.fn()}
      />
    );

    expect(
      screen.getByText(/Multi-Agent Emergency Orchestration Pipeline/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /RUN AI RESPONSE WORKFLOW/i }));

    await waitFor(
      () => {
        expect(onWorkflowComplete).toHaveBeenCalledTimes(1);
      },
      { timeout: 3000 }
    );

    const completedRun = onWorkflowComplete.mock.calls[0][0];
    expect(completedRun.steps.map((s: { agentNumber: number }) => s.agentNumber)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(screen.getByText(/AI RESPONSE RECOMMENDATION/i)).toBeInTheDocument();
    expect(screen.getByText(/AI Explanation Panel/i)).toBeInTheDocument();
  });

  it("renders MissionPlannerView", () => {
    render(
      <MissionPlannerView
        lang="en"
        missions={SEED_MISSIONS}
        incidents={SEED_INCIDENTS}
        onAddMission={vi.fn()}
        onUpdateMission={vi.fn()}
        onLocateIncidentOnMap={vi.fn()}
      />
    );
    expect(screen.getByText(/Rescue Mission Planner/i)).toBeInTheDocument();
  });

  it("renders ResourcesView", () => {
    render(
      <ResourcesView
        resources={SEED_RESOURCES}
        missions={SEED_MISSIONS}
        onAddResource={vi.fn()}
        onUpdateResource={vi.fn()}
      />
    );
    expect(screen.getByText(/Emergency Resource Management/i)).toBeInTheDocument();
  });

  it("renders MonitoringView", () => {
    render(
      <MonitoringView
        lang="en"
        incidents={SEED_INCIDENTS}
        bulletins={SEED_BULLETINS}
      />
    );
    expect(
      screen.getByText(/Cuddalore Disaster Monitoring & Agency Context/i)
    ).toBeInTheDocument();
  });

  it("renders ReportsView with Deliverables Checklist panel", () => {
    const sampleRun = executeFiveAgentWorkflow(
      SEED_INCIDENTS[0],
      [],
      SEED_RESOURCES,
      SEED_VISION_ANALYSES[0]
    );
    render(
      <ReportsView
        lang="en"
        incidents={SEED_INCIDENTS}
        missions={SEED_MISSIONS}
        resources={SEED_RESOURCES}
        visionAnalyses={SEED_VISION_ANALYSES}
        agentRuns={[sampleRun]}
        onNavigateModule={vi.fn()}
      />
    );
    expect(screen.getByText(/Reports & Operational Analytics/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Deliverables Checklist/i })).toBeInTheDocument();
    expect(screen.getByText(/REQ-05 · Five-Agent Coordinated Pipeline/i)).toBeInTheDocument();
  });

  it("renders SettingsView", () => {
    render(
      <SettingsView
        lang="en"
        onChangeLanguage={vi.fn()}
        offlineSimulated={false}
        onToggleOfflineSim={vi.fn()}
        onResetDemoData={vi.fn()}
      />
    );
    expect(screen.getByText(/System Settings & Localisation/i)).toBeInTheDocument();
  });

  it("renders GuidedAssessmentView", () => {
    render(
      <GuidedAssessmentView
        lang="en"
        resources={SEED_RESOURCES}
        onCompleteSave={vi.fn()}
        onNavigateModule={vi.fn()}
      />
    );
    expect(screen.getByText(/Start New Disaster Assessment/i)).toBeInTheDocument();
  });

  it("renders IncidentManagerView", () => {
    render(
      <IncidentManagerView
        lang="en"
        incidents={SEED_INCIDENTS}
        onSaveIncident={vi.fn()}
        onUpdateIncident={vi.fn()}
        onLocateOnMap={vi.fn()}
        onSendToAgents={vi.fn()}
      />
    );
    expect(
      screen.getByText(/Incident Management & Chronological Timeline/i)
    ).toBeInTheDocument();
  });

  it("renders SavedAssessmentsView", () => {
    render(
      <SavedAssessmentsView
        lang="en"
        savedAssessments={SAMPLE_SAVED_ASSESSMENTS}
        incidents={SEED_INCIDENTS}
        missions={SEED_MISSIONS}
        resources={SEED_RESOURCES}
        visionAnalyses={SEED_VISION_ANALYSES}
        onDeleteSaved={vi.fn()}
        onSendToAgents={vi.fn()}
        onLocateOnMap={vi.fn()}
      />
    );
    expect(screen.getByText(/Saved Assessments Archive/i)).toBeInTheDocument();
  });

  it("renders HelpCentreView", () => {
    render(<HelpCentreView onNavigateModule={vi.fn()} />);
    expect(screen.getByText(/RESQ-AI Help Centre/i)).toBeInTheDocument();
  });

  it("recovers cleanly when ErrorBoundary catches a module error", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const ThrowingChild = ({ shouldThrow }: { shouldThrow: boolean }) => {
      if (shouldThrow) throw new Error("Simulated view failure");
      return <p>Recovered module content</p>;
    };

    const { rerender } = render(
      <ErrorBoundary moduleName="Test Module" onResetToDashboard={vi.fn()}>
        <ThrowingChild shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText(/Module Error in Test Module/i)).toBeInTheDocument();

    rerender(
      <ErrorBoundary moduleName="Test Module" onResetToDashboard={vi.fn()}>
        <ThrowingChild shouldThrow={false} />
      </ErrorBoundary>
    );
    fireEvent.click(screen.getByRole("button", { name: /Retry Module/i }));
    expect(screen.getByText(/Recovered module content/i)).toBeInTheDocument();
    spy.mockRestore();
  });
});
