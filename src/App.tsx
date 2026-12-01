import { useEffect, useState } from "react";
import { AgentsView } from "./components/AgentsView";
import { CuddaloreMap } from "./components/CuddaloreMap";
import { DamageAssessmentView } from "./components/DamageAssessmentView";
import { DashboardView } from "./components/DashboardView";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { GeorefView } from "./components/GeorefView";
import { GuidedAssessmentView } from "./components/GuidedAssessmentView";
import { HelpCentreView } from "./components/HelpCentreView";
import { IncidentManagerView } from "./components/IncidentManagerView";
import { MissionPlannerView } from "./components/MissionPlannerView";
import { MonitoringView } from "./components/MonitoringView";
import { ReportsView } from "./components/ReportsView";
import { ResourcesView } from "./components/ResourcesView";
import { SavedAssessmentsView } from "./components/SavedAssessmentsView";
import { SettingsView } from "./components/SettingsView";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { VisionAnalysisView } from "./components/VisionAnalysisView";
import {
  AgentWorkflowRun,
  AppNotification,
  DisasterIncident,
  Language,
  ModuleId,
  MonitoringBulletin,
  RescueMission,
  RescueResource,
  SavedAssessment,
  VerificationStatus,
  VisionAnalysisRecord,
} from "./types/resq";
import { GlobalSearchResult } from "./utils/resqEngine";
import {
  loadPersistedState,
  resetAllDemoData,
  saveIncidents,
  saveLanguage,
  saveMissions,
  saveNotifications,
  saveOfflineSimulated,
  saveResources,
  saveSavedAssessments,
  saveVisionAnalyses,
} from "./utils/storage";

export default function App() {
  const [initial] = useState(() => loadPersistedState());

  const [activeModule, setActiveModule] = useState<ModuleId>("dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [lang, setLang] = useState<Language>(initial.language);
  const [incidents, setIncidents] = useState<DisasterIncident[]>(initial.incidents);
  const [missions, setMissions] = useState<RescueMission[]>(initial.missions);
  const [resources, setResources] = useState<RescueResource[]>(initial.resources);
  const [visionAnalyses, setVisionAnalyses] = useState<VisionAnalysisRecord[]>(
    initial.visionAnalyses
  );
  const [bulletins, setBulletins] = useState<MonitoringBulletin[]>(initial.bulletins);
  const [notifications, setNotifications] = useState<AppNotification[]>(initial.notifications);
  const [savedAssessments, setSavedAssessments] = useState<SavedAssessment[]>(
    initial.savedAssessments
  );
  const [offlineSimulated, setOfflineSimulated] = useState<boolean>(initial.offlineSimulated);

  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [aiConfigured, setAiConfigured] = useState<boolean>(false);

  const [focusedIncidentId, setFocusedIncidentId] = useState<string | null>(
    initial.incidents[0]?.id ?? null
  );
  const [agentIncidentId, setAgentIncidentId] = useState<string>(
    initial.incidents[0]?.id ?? ""
  );
  const [agentRuns, setAgentRuns] = useState<AgentWorkflowRun[]>([]);

  const [georefPrefillCoords, setGeorefPrefillCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [georefPrefillMedia, setGeorefPrefillMedia] = useState<{
    url: string;
    locality: string;
    visionId?: string;
  } | null>(null);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.configured === "boolean") {
          setAiConfigured(data.configured);
        }
      })
      .catch(() => {
        setAiConfigured(false);
      });
  }, []);

  const isOffline = offlineSimulated || !browserOnline;

  const handleToggleLanguage = () => {
    const next: Language = lang === "en" ? "ta" : "en";
    setLang(next);
    saveLanguage(next);
  };

  const handleChangeLanguage = (next: Language) => {
    setLang(next);
    saveLanguage(next);
  };

  const handleToggleOfflineSim = (val: boolean) => {
    setOfflineSimulated(val);
    saveOfflineSimulated(val);
  };

  const handleSaveIncident = (inc: DisasterIncident) => {
    const next = [inc, ...incidents];
    setIncidents(next);
    saveIncidents(next);
    setFocusedIncidentId(inc.id);
    setAgentIncidentId(inc.id);

    const newNotif: AppNotification = {
      id: `not-${Date.now()}`,
      title: `New GPS-Free Incident: ${inc.locality}`,
      message: `${inc.lat.toFixed(4)}°N, ${inc.lng.toFixed(4)}°E via ${inc.georefSource}`,
      severity: inc.severity,
      timestampIso: new Date().toISOString(),
      read: false,
      targetModule: "map",
    };
    const nextNotifs = [newNotif, ...notifications];
    setNotifications(nextNotifs);
    saveNotifications(nextNotifs);
  };

  const handleUpdateIncident = (updated: DisasterIncident) => {
    const next = incidents.map((inc) => (inc.id === updated.id ? updated : inc));
    setIncidents(next);
    saveIncidents(next);
  };

  const handleUpdateVerification = (
    incidentId: string,
    status: VerificationStatus,
    reviewer: string
  ) => {
    const next = incidents.map((inc) =>
      inc.id === incidentId
        ? {
            ...inc,
            verificationStatus: status,
            verifiedBy: reviewer,
            timeline: [
              ...(inc.timeline ?? []),
              {
                id: `tl-${Date.now()}`,
                timestampIso: new Date().toISOString(),
                actor: reviewer,
                action: "Verification Updated",
                detail: `Status updated to ${status} by ${reviewer}.`,
              },
            ],
          }
        : inc
    );
    setIncidents(next);
    saveIncidents(next);
  };

  const handleAddVisionAnalysis = (record: VisionAnalysisRecord) => {
    const next = [record, ...visionAnalyses];
    setVisionAnalyses(next);
    saveVisionAnalyses(next);
  };

  const handleWorkflowComplete = (run: AgentWorkflowRun) => {
    setAgentRuns((prev) => [run, ...prev.filter((r) => r.id !== run.id)]);
  };

  const handleApproveCreateMission = (run: AgentWorkflowRun): RescueMission => {
    const mission: RescueMission = {
      ...run.suggestedMission,
      id: `mis-${Date.now()}`,
      code: `CUD-OP-${String(missions.length + 1).padStart(2, "0")}`,
      stage: "Approved",
      humanApproved: true,
      approvedBy: "Duty Officer (Approved in 5-Agent Console)",
      createdAtIso: new Date().toISOString(),
    };
    const next = [mission, ...missions];
    setMissions(next);
    saveMissions(next);
    return mission;
  };

  const handleSaveAssessmentFromAgents = (run: AgentWorkflowRun, inc: DisasterIncident) => {
    const record: SavedAssessment = {
      id: `sav-${Date.now()}`,
      title: `${inc.locality} — Five-Agent Assessment`,
      incidentId: inc.id,
      locality: inc.locality,
      taluk: inc.taluk,
      disasterType: inc.disasterType,
      severity: inc.severity,
      lat: inc.lat,
      lng: inc.lng,
      savedAtIso: new Date().toISOString(),
      summary: run.combinedRecommendation,
      visionRecordId: inc.visionAnalysisId,
      agentRun: run,
      isDemoData: false,
    };
    const next = [record, ...savedAssessments];
    setSavedAssessments(next);
    saveSavedAssessments(next);
  };

  const handleGuidedCompleteSave = (payload: {
    incident: DisasterIncident;
    vision: VisionAnalysisRecord;
    agentRun: AgentWorkflowRun;
    savedAssessment: SavedAssessment;
    mission?: RescueMission;
  }) => {
    const nextIncidents = [payload.incident, ...incidents];
    setIncidents(nextIncidents);
    saveIncidents(nextIncidents);

    const nextVision = [payload.vision, ...visionAnalyses];
    setVisionAnalyses(nextVision);
    saveVisionAnalyses(nextVision);

    setAgentRuns((prev) => [payload.agentRun, ...prev]);

    const nextSaved = [payload.savedAssessment, ...savedAssessments];
    setSavedAssessments(nextSaved);
    saveSavedAssessments(nextSaved);

    if (payload.mission) {
      const nextMissions = [payload.mission, ...missions];
      setMissions(nextMissions);
      saveMissions(nextMissions);
    }

    setFocusedIncidentId(payload.incident.id);
    setAgentIncidentId(payload.incident.id);

    const newNotif: AppNotification = {
      id: `not-${Date.now()}`,
      title: `Guided Assessment Completed: ${payload.incident.locality}`,
      message: `${payload.incident.disasterType} (${payload.incident.severity}) saved GPS-free at ${payload.incident.lat.toFixed(4)}°N, ${payload.incident.lng.toFixed(4)}°E`,
      severity: payload.incident.severity,
      timestampIso: new Date().toISOString(),
      read: false,
      targetModule: "saved",
    };
    const nextNotifs = [newNotif, ...notifications];
    setNotifications(nextNotifs);
    saveNotifications(nextNotifs);
  };

  const handleDeleteSavedAssessment = (id: string) => {
    const next = savedAssessments.filter((s) => s.id !== id);
    setSavedAssessments(next);
    saveSavedAssessments(next);
  };

  const handleAddMission = (mission: RescueMission) => {
    const next = [mission, ...missions];
    setMissions(next);
    saveMissions(next);
  };

  const handleUpdateMission = (updated: RescueMission) => {
    const next = missions.map((m) => (m.id === updated.id ? updated : m));
    setMissions(next);
    saveMissions(next);
  };

  const handleAddResource = (resource: RescueResource) => {
    const next = [resource, ...resources];
    setResources(next);
    saveResources(next);
  };

  const handleUpdateResource = (updated: RescueResource) => {
    const next = resources.map((r) => (r.id === updated.id ? updated : r));
    setResources(next);
    saveResources(next);
  };

  const handleMarkAllRead = () => {
    const next = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(next);
    saveNotifications(next);
  };

  const handleSelectSearchResult = (res: GlobalSearchResult) => {
    if (res.incidentId) {
      setFocusedIncidentId(res.incidentId);
      setAgentIncidentId(res.incidentId);
    }
    setActiveModule(res.targetModule);
  };

  const handleResetDemoData = () => {
    const restored = resetAllDemoData();
    setIncidents(restored.incidents);
    setMissions(restored.missions);
    setResources(restored.resources);
    setVisionAnalyses(restored.visionAnalyses);
    setBulletins(restored.bulletins);
    setNotifications(restored.notifications);
    setSavedAssessments(restored.savedAssessments);
    setLang(restored.language);
    setOfflineSimulated(restored.offlineSimulated);
    setAgentRuns([]);
  };

  const pendingApprovals = missions.filter((m) => !m.humanApproved).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#07111F] text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-4 focus:py-2.5 focus:rounded-lg focus:bg-cyan-400 focus:text-slate-950 focus:font-bold focus:text-xs focus:outline-none focus:ring-2 focus:ring-white"
      >
        Skip to content
      </a>

      <TopBar
        lang={lang}
        onToggleLanguage={handleToggleLanguage}
        isOffline={isOffline}
        aiConfigured={aiConfigured}
        notifications={notifications}
        incidents={incidents}
        missions={missions}
        resources={resources}
        savedAssessments={savedAssessments}
        onMarkAllRead={handleMarkAllRead}
        onNavigateModule={setActiveModule}
        onSelectSearchResult={handleSelectSearchResult}
        onOpenMobileNav={() => setMobileNavOpen(true)}
      />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          activeModule={activeModule}
          onSelectModule={setActiveModule}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          lang={lang}
          pendingApprovalCount={pendingApprovals}
          savedCount={savedAssessments.length}
        />

        <main
          id="main-content"
          tabIndex={-1}
          aria-label="RESQ-AI Command Workspace"
          className="flex-1 min-w-0 p-4 sm:p-5 lg:p-6 overflow-y-auto focus:outline-none"
        >
          <div className="max-w-[1440px] mx-auto space-y-4">
            {!initial.storageAvailable && (
              <div
                role="status"
                aria-live="polite"
                className="bg-amber-500/10 border border-amber-400/35 rounded-lg px-3.5 py-2 text-xs text-amber-200"
              >
                Browser localStorage is unavailable or restricted. Changes are kept in memory for this session only.
              </div>
            )}
            <ErrorBoundary
              key={activeModule}
              moduleName={activeModule}
              onResetToDashboard={() => setActiveModule("dashboard")}
            >
            {activeModule === "dashboard" && (
              <DashboardView
                lang={lang}
                incidents={incidents}
                missions={missions}
                resources={resources}
                visionAnalyses={visionAnalyses}
                savedAssessments={savedAssessments}
                notifications={notifications}
                latestAgentRun={agentRuns[0] ?? null}
                aiConfigured={aiConfigured}
                isOffline={isOffline}
                onNavigateModule={setActiveModule}
                onFocusIncidentOnMap={(id) => {
                  setFocusedIncidentId(id);
                  setActiveModule("map");
                }}
                onSelectIncidentForAgents={(id) => {
                  setAgentIncidentId(id);
                  setActiveModule("agents");
                }}
              />
            )}

            {activeModule === "quickstart" && (
              <GuidedAssessmentView
                lang={lang}
                resources={resources}
                onCompleteSave={handleGuidedCompleteSave}
                onNavigateModule={setActiveModule}
              />
            )}

            {activeModule === "map" && (
              <CuddaloreMap
                incidents={incidents}
                lang={lang}
                isOffline={isOffline}
                focusedIncidentId={focusedIncidentId}
                onSendToAgents={(id) => {
                  setAgentIncidentId(id);
                  setActiveModule("agents");
                }}
                onNavigateModule={setActiveModule}
                onManualCoordinatePick={(lat, lng) => {
                  setGeorefPrefillCoords({ lat, lng });
                  setActiveModule("georef");
                }}
              />
            )}

            {activeModule === "incidents" && (
              <IncidentManagerView
                lang={lang}
                incidents={incidents}
                focusedIncidentId={focusedIncidentId}
                onSaveIncident={handleSaveIncident}
                onUpdateIncident={handleUpdateIncident}
                onLocateOnMap={(id) => {
                  setFocusedIncidentId(id);
                  setActiveModule("map");
                }}
                onSendToAgents={(id) => {
                  setAgentIncidentId(id);
                  setActiveModule("agents");
                }}
              />
            )}

            {activeModule === "vision" && (
              <VisionAnalysisView
                lang={lang}
                analyses={visionAnalyses}
                aiConfigured={aiConfigured}
                isOffline={isOffline}
                onAddAnalysis={handleAddVisionAnalysis}
                onSendToGeoref={(url, locality, visionId) => {
                  setGeorefPrefillMedia({ url, locality, visionId });
                  setActiveModule("georef");
                }}
                onNavigateModule={setActiveModule}
              />
            )}

            {activeModule === "damage" && (
              <DamageAssessmentView
                lang={lang}
                incidents={incidents}
                onUpdateVerification={handleUpdateVerification}
                onSendToAgents={(id) => {
                  setAgentIncidentId(id);
                  setActiveModule("agents");
                }}
              />
            )}

            {activeModule === "georef" && (
              <GeorefView
                initialCoords={georefPrefillCoords}
                initialMedia={georefPrefillMedia}
                onSaveIncident={handleSaveIncident}
                onNavigateToMap={(id) => {
                  if (id) setFocusedIncidentId(id);
                  setActiveModule("map");
                }}
              />
            )}

            {activeModule === "agents" && (
              <AgentsView
                lang={lang}
                incidents={incidents}
                resources={resources}
                visionAnalyses={visionAnalyses}
                selectedIncidentId={agentIncidentId}
                onSelectIncidentId={setAgentIncidentId}
                aiConfigured={aiConfigured}
                isOffline={isOffline}
                latestRun={agentRuns.find((r) => r.incidentId === agentIncidentId) ?? null}
                onWorkflowComplete={handleWorkflowComplete}
                onApproveCreateMission={handleApproveCreateMission}
                onSaveAssessment={handleSaveAssessmentFromAgents}
                onNavigateMissions={() => setActiveModule("missions")}
              />
            )}

            {activeModule === "saved" && (
              <SavedAssessmentsView
                lang={lang}
                savedAssessments={savedAssessments}
                incidents={incidents}
                missions={missions}
                resources={resources}
                visionAnalyses={visionAnalyses}
                onDeleteSaved={handleDeleteSavedAssessment}
                onSendToAgents={(id) => {
                  setAgentIncidentId(id);
                  setActiveModule("agents");
                }}
                onLocateOnMap={(id) => {
                  setFocusedIncidentId(id);
                  setActiveModule("map");
                }}
              />
            )}

            {activeModule === "missions" && (
              <MissionPlannerView
                lang={lang}
                missions={missions}
                incidents={incidents}
                onAddMission={handleAddMission}
                onUpdateMission={handleUpdateMission}
                onLocateIncidentOnMap={(id) => {
                  setFocusedIncidentId(id);
                  setActiveModule("map");
                }}
              />
            )}

            {activeModule === "resources" && (
              <ResourcesView
                resources={resources}
                missions={missions}
                onAddResource={handleAddResource}
                onUpdateResource={handleUpdateResource}
              />
            )}

            {activeModule === "monitoring" && (
              <MonitoringView
                lang={lang}
                incidents={incidents}
                bulletins={bulletins}
              />
            )}

            {activeModule === "reports" && (
              <ReportsView
                lang={lang}
                incidents={incidents}
                missions={missions}
                resources={resources}
                visionAnalyses={visionAnalyses}
                agentRuns={agentRuns}
                onNavigateModule={setActiveModule}
              />
            )}

            {activeModule === "help" && (
              <HelpCentreView onNavigateModule={setActiveModule} />
            )}

            {activeModule === "settings" && (
              <SettingsView
                lang={lang}
                onChangeLanguage={handleChangeLanguage}
                offlineSimulated={offlineSimulated}
                onToggleOfflineSim={handleToggleOfflineSim}
                onResetDemoData={handleResetDemoData}
              />
            )}
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}
