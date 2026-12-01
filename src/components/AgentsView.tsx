import {
  BookmarkPlus,
  Bot,
  CheckCircle2,
  Compass,
  HeartPulse,
  HelpCircle,
  MapPin,
  Package,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { SEED_INFRASTRUCTURE } from "../data/cuddaloreSeed";
import {
  AgentStepOutput,
  AgentWorkflowRun,
  DisasterIncident,
  Language,
  RescueMission,
  RescueResource,
  VisionAnalysisRecord,
} from "../types/resq";
import { formatInr, formatIstDateTime, t } from "../utils/localization";
import { executeFiveAgentWorkflow, findNearestAssets } from "../utils/resqEngine";
import { SeverityIndicator } from "./SeverityIndicator";

interface AgentsViewProps {
  lang: Language;
  incidents: DisasterIncident[];
  resources: RescueResource[];
  visionAnalyses: VisionAnalysisRecord[];
  selectedIncidentId: string;
  onSelectIncidentId: (id: string) => void;
  aiConfigured: boolean;
  isOffline: boolean;
  latestRun: AgentWorkflowRun | null;
  onWorkflowComplete: (run: AgentWorkflowRun) => void;
  onApproveCreateMission: (run: AgentWorkflowRun) => RescueMission;
  onSaveAssessment: (run: AgentWorkflowRun, incident: DisasterIncident) => void;
  onNavigateMissions: () => void;
}

const AGENT_META = [
  {
    num: 1,
    name: "Disaster Assessment Agent",
    icon: ShieldAlert,
    purpose: "Evaluates hazard severity, flood depth, and structural damage from field inputs.",
  },
  {
    num: 2,
    name: "Survivor Prioritisation Agent",
    icon: HeartPulse,
    purpose: "Ranks life-safety urgency using exposure, road blockage, and coastal surge indicators.",
  },
  {
    num: 3,
    name: "Geospatial Intelligence Agent",
    icon: Compass,
    purpose: "Finds nearest illustrative shelters, hospitals, and safe bypass routes from GPS-free coordinates.",
  },
  {
    num: 4,
    name: "Resource Allocation Agent",
    icon: Package,
    purpose: "Matches rescue boats, ambulances, teams, and medical kits against available district pools.",
  },
  {
    num: 5,
    name: "Mission Planning Agent",
    icon: MapPin,
    purpose: "Combines all four upstream agent findings into an actionable, human-approved response plan.",
  },
] as const;

export function AgentsView({
  lang,
  incidents,
  resources,
  visionAnalyses,
  selectedIncidentId,
  onSelectIncidentId,
  aiConfigured,
  isOffline,
  latestRun,
  onWorkflowComplete,
  onApproveCreateMission,
  onSaveAssessment,
  onNavigateMissions,
}: AgentsViewProps) {
  const [runningStep, setRunningStep] = useState<number | null>(null);
  const [activeRun, setActiveRun] = useState<AgentWorkflowRun | null>(latestRun);
  const [createdMissionCode, setCreatedMissionCode] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  const selectedIncident =
    incidents.find((i) => i.id === selectedIncidentId) ?? incidents[0];

  useEffect(() => {
    if (latestRun && latestRun.incidentId === selectedIncident?.id) {
      setActiveRun(latestRun);
    }
  }, [latestRun, selectedIncident?.id]);

  const handleRunWorkflow = async () => {
    if (!selectedIncident) return;
    setCreatedMissionCode(null);
    setSavedFeedback(null);
    setRunningStep(1);

    const linkedVision = visionAnalyses.find(
      (v) => v.id === selectedIncident.visionAnalysisId || v.linkedIncidentId === selectedIncident.id
    );

    const baseRun = executeFiveAgentWorkflow(
      selectedIncident,
      SEED_INFRASTRUCTURE,
      resources,
      linkedVision
    );

    if (aiConfigured && !isOffline) {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 4000);
      try {
        const nearbyAssets = findNearestAssets(
          selectedIncident.lat,
          selectedIncident.lng,
          SEED_INFRASTRUCTURE,
          undefined,
          4
        );
        const resp = await fetch("/api/ai/orchestrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            incident: selectedIncident,
            nearbyAssets,
            resources,
          }),
        });
        const data = await resp.json();
        if (resp.ok && data.mode === "gemini_orchestration" && data.outputs) {
          const o = data.outputs;
          baseRun.mode = "AI-ASSISTED";
          baseRun.steps[0].outputSummary = o.assessmentSummary || baseRun.steps[0].outputSummary;
          baseRun.steps[1].outputSummary = o.survivorSummary || baseRun.steps[1].outputSummary;
          baseRun.steps[2].outputSummary = o.geospatialSummary || baseRun.steps[2].outputSummary;
          baseRun.steps[3].outputSummary = o.resourceSummary || baseRun.steps[3].outputSummary;
          baseRun.steps[4].outputSummary = o.missionSummary || baseRun.steps[4].outputSummary;
          baseRun.steps.forEach((s) => {
            s.modeLabel = "AI-ASSISTED";
          });
          if (o.combinedRecommendation) {
            baseRun.combinedRecommendation = o.combinedRecommendation;
          }
          if (Array.isArray(o.operationalRisks) && o.operationalRisks.length > 0) {
            baseRun.operationalRisks = o.operationalRisks;
          }
        }
      } catch {
        // Fallback transparently remains DEMO RULE-BASED
      } finally {
        window.clearTimeout(timeoutId);
      }
    }

    for (let step = 1; step <= 5; step++) {
      setRunningStep(step);
      const partialSteps: AgentStepOutput[] = baseRun.steps.map((s) => ({
        ...s,
        status: s.agentNumber < step ? "completed" : s.agentNumber === step ? "running" : "idle",
      }));
      setActiveRun({
        ...baseRun,
        steps: partialSteps,
      });
      await new Promise((r) => setTimeout(r, 150));
    }

    setRunningStep(null);
    setActiveRun(baseRun);
    onWorkflowComplete(baseRun);
  };

  const handleApproveMission = () => {
    if (!activeRun || activeRun.humanApprovalStatus === "Approved & Converted to Mission") return;
    const mission = onApproveCreateMission(activeRun);
    const updated: AgentWorkflowRun = {
      ...activeRun,
      humanApprovalStatus: "Approved & Converted to Mission",
    };
    setActiveRun(updated);
    onWorkflowComplete(updated);
    setCreatedMissionCode(mission.code);
  };

  const handleSaveSnapshot = () => {
    if (!activeRun || !selectedIncident) return;
    onSaveAssessment(activeRun, selectedIncident);
    setSavedFeedback("Assessment saved to Saved Assessments archive.");
  };

  const progressPct =
    runningStep !== null
      ? Math.round(((runningStep - 1) / 5) * 100)
      : activeRun
      ? 100
      : 0;

  return (
    <div className="space-y-4">
      {/* Orchestration Header */}
      <div className="bg-[#0C1A2E] border border-sky-400/20 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium">
              <Bot className="h-4 w-4" />
              <span>
                Five-Agent Coordinated Response System ·{" "}
                {aiConfigured && !isOffline ? "AI-Assisted + Rules" : "DEMO RULE-BASED ENGINE"}
              </span>
            </div>
            <h1 className="font-display text-xl font-bold text-white">
              Multi-Agent Emergency Orchestration Pipeline
            </h1>
            <p className="text-xs text-slate-400">
              {t("humanApprovalNote", lang)} — outputs never auto-dispatch real emergency services.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedIncident?.id ?? ""}
              onChange={(e) => onSelectIncidentId(e.target.value)}
              aria-label="Select Cuddalore incident for five-agent workflow"
              className="px-3 py-2.5 rounded-lg bg-[#07111F] border border-sky-400/25 text-xs text-slate-100 max-w-xs"
            >
              {incidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  [{inc.severity}] {inc.taluk}: {inc.locality}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleRunWorkflow}
              disabled={runningStep !== null || !selectedIncident}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold text-xs tracking-wide transition-colors whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {runningStep !== null
                ? `Processing Agent ${runningStep}/5...`
                : t("runWorkflow", lang)}
            </button>
          </div>
        </div>

        {/* Workflow Progress Bar & Live Status */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">
              Selected Incident:{" "}
              <span className="text-slate-100 font-medium">{selectedIncident?.title}</span>
            </span>
            <span
              role="status"
              aria-live="polite"
              className="font-mono tabular-nums text-cyan-300"
            >
              {runningStep !== null
                ? `Running Agent ${runningStep} of 5 (${progressPct}%)`
                : `${progressPct}% Pipeline`}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Five-agent workflow completion progress"
            className="h-2 rounded-full bg-[#07111F] overflow-hidden border border-sky-400/15"
          >
            <div
              className="h-full bg-cyan-400 transition-[width] duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Five Cooperating Agents Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
        {AGENT_META.map((meta) => {
          const Icon = meta.icon;
          const stepData = activeRun?.steps.find((s) => s.agentNumber === meta.num);
          const status = stepData?.status ?? "idle";

          return (
            <div
              key={meta.num}
              className={`rounded-xl border p-4 flex flex-col justify-between space-y-3 transition-colors ${
                status === "running"
                  ? "bg-cyan-500/10 border-cyan-400"
                  : status === "completed"
                  ? "bg-[#0C1A2E] border-emerald-400/35"
                  : "bg-[#0C1A2E] border-sky-400/15"
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-lg bg-[#07111F] border border-sky-400/25 flex items-center justify-center">
                      <Icon className="h-4 w-4 text-cyan-300" />
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-cyan-300">
                      AGENT 0{meta.num}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      status === "completed"
                        ? "text-emerald-400"
                        : status === "running"
                        ? "text-cyan-300"
                        : "text-slate-400"
                    }`}
                  >
                    {status === "completed"
                      ? "Completed"
                      : status === "running"
                      ? "Running..."
                      : "Standby"}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-sm font-bold text-white">{meta.name}</h2>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    <span className="text-slate-300 font-medium">Purpose:</span>{" "}
                    {stepData?.purpose ?? meta.purpose}
                  </p>
                </div>

                {stepData && status !== "idle" ? (
                  <div className="space-y-2 text-xs pt-2 border-t border-sky-400/10">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400">Information Received</p>
                      <p className="text-[11px] text-slate-300">{stepData.inputSummary}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400">Findings</p>
                      <p className="text-slate-200 leading-relaxed">{stepData.outputSummary}</p>
                    </div>
                    <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-2">
                      <p className="text-[11px] font-semibold text-cyan-300">Recommendation</p>
                      <p className="text-[11px] text-slate-200 mt-0.5 leading-relaxed">
                        {stepData.recommendation}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 pt-2 border-t border-sky-400/10">
                    Awaiting workflow trigger to process Cuddalore incident data.
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-sky-400/10 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">
                  {stepData?.modeLabel ?? "DEMO RULE-BASED"}
                </span>
                <span className="font-mono tabular-nums text-slate-200 font-semibold">
                  {stepData && status === "completed"
                    ? `${stepData.confidence}% · Verified`
                    : "--"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* AI Explanation Panel + Final AI RESPONSE RECOMMENDATION */}
      {activeRun && runningStep === null && (
        <div className="space-y-4">
          {/* AI Explanation Panel */}
          <div className="bg-[#0C1A2E] border border-sky-400/20 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-cyan-300" />
              <h2 className="font-display text-base font-bold text-white">
                AI Explanation Panel — Why These Priorities & Resources Were Selected
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {activeRun.explanationSummary.map((line, i) => (
                <div
                  key={i}
                  className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 text-xs text-slate-200 leading-relaxed"
                >
                  {line}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2 pt-1">
              {activeRun.steps.map((s) => (
                <div key={s.agentNumber} className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10 text-[11px]">
                  <p className="font-semibold text-cyan-300">{s.agentName}</p>
                  <p className="text-slate-400 mt-0.5 leading-relaxed">{s.explanationWhy}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Final AI RESPONSE RECOMMENDATION + Human Approval Gate */}
          <div className="bg-[#0C1A2E] border border-cyan-400/30 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-cyan-300" />
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    {t("aiResponseRecommendation", lang)} ({activeRun.mode})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Generated {formatIstDateTime(activeRun.executedAtIso)} · Status:{" "}
                    <span className="text-amber-300 font-medium">{activeRun.humanApprovalStatus}</span>
                  </p>
                </div>
              </div>
              <SeverityIndicator severity={activeRun.suggestedMission.priority} lang={lang} />
            </div>

            <p className="text-sm text-slate-100 leading-relaxed bg-[#07111F] border border-sky-400/15 rounded-lg p-3.5">
              {activeRun.combinedRecommendation}
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
              <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3 space-y-1">
                <p className="font-semibold text-slate-300">Recommended Route</p>
                <p className="text-slate-200 leading-relaxed">{activeRun.recommendedRoute}</p>
              </div>

              <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3 space-y-1">
                <p className="font-semibold text-slate-300">Draft Resource Package</p>
                <p className="text-slate-200 font-mono tabular-nums">
                  {activeRun.suggestedMission.requiredTeams} Teams ·{" "}
                  {activeRun.suggestedMission.requiredBoats} Boats ·{" "}
                  {activeRun.suggestedMission.requiredAmbulances} Ambulances ·{" "}
                  {activeRun.suggestedMission.medicalKitsRequired} Med Kits
                </p>
                <p className="text-cyan-300 font-mono tabular-nums">
                  Est. Budget: {formatInr(activeRun.suggestedMission.estimatedCostInr)}
                </p>
              </div>

              <div className="bg-[#07111F] border border-sky-400/15 rounded-lg p-3 space-y-1">
                <p className="font-semibold text-orange-300">Operational Risks Identified</p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-300">
                  {activeRun.operationalRisks.map((risk, idx) => (
                    <li key={idx}>{risk}</li>
                  ))}
                </ul>
              </div>
            </div>

            {savedFeedback && (
              <p role="status" aria-live="polite" className="text-xs text-emerald-200 font-medium">
                {savedFeedback}
              </p>
            )}

            {/* Mandatory Human Approval & Save Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sky-400/15">
              <p className="text-xs text-slate-300">
                Authorisation Gate: Review AI reasoning above before approving or creating a Rescue Mission.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSaveSnapshot}
                  className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#10223B] hover:bg-[#173255] border border-sky-400/25 text-slate-100 font-medium text-xs transition-colors"
                >
                  <BookmarkPlus className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  Save Assessment
                </button>

                {activeRun.humanApprovalStatus === "Awaiting Human Approval" ? (
                  <button
                    type="button"
                    onClick={handleApproveMission}
                    className="touch-target inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Approve & Create Rescue Mission
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onNavigateMissions}
                    className="touch-target inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500/20 border border-cyan-400 text-cyan-200 font-semibold text-xs hover:bg-cyan-500/30"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                    Mission {createdMissionCode ?? ""} Created — Open Planner
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
