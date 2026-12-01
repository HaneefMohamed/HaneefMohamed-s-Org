import { MapPin, Navigation, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";
import {
  DisasterIncident,
  Language,
  MissionStage,
  RescueMission,
  Severity,
} from "../types/resq";
import { formatInr, formatIstDateTime } from "../utils/localization";
import { sanitizeTextInput } from "../utils/security";
import { SeverityIndicator } from "./SeverityIndicator";

interface MissionPlannerViewProps {
  lang: Language;
  missions: RescueMission[];
  incidents: DisasterIncident[];
  onAddMission: (mission: RescueMission) => void;
  onUpdateMission: (mission: RescueMission) => void;
  onLocateIncidentOnMap: (incidentId: string) => void;
}

const STAGES: MissionStage[] = ["Pending", "Approved", "Assigned", "In Progress", "Completed"];

export function MissionPlannerView({
  lang,
  missions,
  incidents,
  onAddMission,
  onUpdateMission,
  onLocateIncidentOnMap,
}: MissionPlannerViewProps) {
  const [stageFilter, setStageFilter] = useState<MissionStage | "All">("All");
  const [showForm, setShowForm] = useState(false);

  const [incidentId, setIncidentId] = useState(incidents[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [assignedTeam, setAssignedTeam] = useState("SDRF Unit Bravo (Demo)");
  const [requiredTeams, setRequiredTeams] = useState("1");
  const [requiredAmbulances, setRequiredAmbulances] = useState("1");
  const [requiredBoats, setRequiredBoats] = useState("1");
  const [medicalKits, setMedicalKits] = useState("15");
  const [foodWater, setFoodWater] = useState("100");
  const [recommendedAction, setRecommendedAction] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const filtered = missions.filter((m) => stageFilter === "All" || m.stage === stageFilter);

  const handleCreateMission = (e: React.FormEvent) => {
    e.preventDefault();
    const inc = incidents.find((i) => i.id === incidentId) ?? incidents[0];
    const safeTitle = sanitizeTextInput(title, 140);
    if (!inc || !safeTitle) return;

    const newMission: RescueMission = {
      id: `mis-${Date.now()}`,
      code: `CUD-OP-${String(missions.length + 1).padStart(2, "0")}`,
      title: safeTitle,
      incidentId: inc.id,
      locationName: inc.locality,
      taluk: inc.taluk,
      lat: inc.lat,
      lng: inc.lng,
      priority: inc.severity,
      stage: "Pending",
      assignedTeam: sanitizeTextInput(assignedTeam, 100) || "Unassigned",
      requiredTeams: Math.min(50, Math.max(1, Math.round(Number(requiredTeams) || 1))),
      requiredAmbulances: Math.min(100, Math.max(0, Math.round(Number(requiredAmbulances) || 0))),
      requiredBoats: Math.min(100, Math.max(0, Math.round(Number(requiredBoats) || 0))),
      medicalKitsRequired: Math.min(5000, Math.max(0, Math.round(Number(medicalKits) || 0))),
      foodWaterPackets: Math.min(50000, Math.max(0, Math.round(Number(foodWater) || 0))),
      shelterCapacityNeeded: inc.affectedPeopleEstimate,
      roadAccessibility: inc.roadAccessibility,
      recommendedAction: sanitizeTextInput(recommendedAction, 300) || inc.recommendedAction,
      estimatedCostInr: 75000,
      createdAtIso: new Date().toISOString(),
      humanApproved: false,
      isDemoData: false,
    };

    onAddMission(newMission);
    setTitle("");
    setRecommendedAction("");
    setShowForm(false);
    setStatusMessage(`Created draft rescue mission "${newMission.title}" (${newMission.code}).`);
  };

  const handleStageChange = (mission: RescueMission, nextStage: MissionStage) => {
    onUpdateMission({
      ...mission,
      stage: nextStage,
      humanApproved: nextStage !== "Pending" ? true : mission.humanApproved,
      approvedBy: nextStage !== "Pending" && !mission.approvedBy ? "Duty Officer (Demo)" : mission.approvedBy,
    });
    setStatusMessage(`Updated mission ${mission.code} stage to ${nextStage}.`);
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Rescue Mission Planner</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            DEMO PLANNING ONLY · Never automatically dispatches real emergency services
          </p>
        </div>

        <button
          type="button"
          aria-expanded={showForm}
          onClick={() => setShowForm((prev) => !prev)}
          className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {showForm ? "Close Mission Form" : "Create Demo Mission"}
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="bg-emerald-500/10 border border-emerald-400/35 rounded-xl px-4 py-2.5 text-xs text-emerald-200"
        >
          {statusMessage}
        </div>
      )}

      {/* Create Mission Form */}
      {showForm && (
        <form
          onSubmit={handleCreateMission}
          className="bg-[#0C1A2E] border border-cyan-400/30 rounded-xl p-4 space-y-3 text-xs"
        >
          <h2 className="font-display text-base font-semibold text-white">
            New Demonstration Rescue Mission
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="mis-inc" className="block text-slate-300 mb-1">
                Linked Incident
              </label>
              <select
                id="mis-inc"
                value={incidentId}
                onChange={(e) => setIncidentId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              >
                {incidents.map((inc) => (
                  <option key={inc.id} value={inc.id}>
                    [{inc.severity}] {inc.locality} ({inc.taluk})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mis-title" className="block text-slate-300 mb-1">
                Mission Title *
              </label>
              <input
                id="mis-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Kurinjipadi Evacuation & Ration Drop"
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="mis-team" className="block text-slate-300 mb-1">
                Assigned Rescue Team
              </label>
              <input
                id="mis-team"
                type="text"
                value={assignedTeam}
                onChange={(e) => setAssignedTeam(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label htmlFor="mis-teams" className="block text-slate-300 mb-1">
                Rescue Teams
              </label>
              <input
                id="mis-teams"
                type="number"
                min={1}
                value={requiredTeams}
                onChange={(e) => setRequiredTeams(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="mis-amb" className="block text-slate-300 mb-1">
                Ambulances
              </label>
              <input
                id="mis-amb"
                type="number"
                min={0}
                value={requiredAmbulances}
                onChange={(e) => setRequiredAmbulances(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="mis-boats" className="block text-slate-300 mb-1">
                Rescue Boats
              </label>
              <input
                id="mis-boats"
                type="number"
                min={0}
                value={requiredBoats}
                onChange={(e) => setRequiredBoats(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="mis-med" className="block text-slate-300 mb-1">
                Medical Kits
              </label>
              <input
                id="mis-med"
                type="number"
                min={0}
                value={medicalKits}
                onChange={(e) => setMedicalKits(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="mis-food" className="block text-slate-300 mb-1">
                Food/Water Packs
              </label>
              <input
                id="mis-food"
                type="number"
                min={0}
                value={foodWater}
                onChange={(e) => setFoodWater(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mis-action" className="block text-slate-300 mb-1">
              Recommended Operational Action
            </label>
            <input
              id="mis-action"
              type="text"
              value={recommendedAction}
              onChange={(e) => setRecommendedAction(e.target.value)}
              placeholder="Optional override of incident action plan..."
              className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold"
          >
            Save Draft Mission (Pending Approval)
          </button>
        </form>
      )}

      {/* Stage Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter rescue missions by stage">
        {(["All", ...STAGES] as const).map((st) => (
          <button
            key={st}
            type="button"
            aria-pressed={stageFilter === st}
            onClick={() => setStageFilter(st)}
            className={`touch-target px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              stageFilter === st
                ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                : "bg-[#0C1A2E] border-sky-400/15 text-slate-300 hover:text-white"
            }`}
          >
            {st} ({st === "All" ? missions.length : missions.filter((m) => m.stage === st).length})
          </button>
        ))}
      </div>

      {/* Mission Cards */}
      <div className="space-y-3">
        {filtered.map((mission) => (
          <div
            key={mission.id}
            className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-cyan-300">{mission.code}</span>
                  <SeverityIndicator severity={mission.priority as Severity} lang={lang} />
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-300 font-medium">{mission.stage}</span>
                  <span className="text-slate-400">·</span>
                  <span className={mission.humanApproved ? "text-emerald-400" : "text-orange-400"}>
                    {mission.humanApproved ? "Human Approved" : "Awaiting Human Approval"}
                  </span>
                </div>
                <h2 className="font-display text-base font-bold text-white">{mission.title}</h2>
                <p className="text-xs text-slate-400">
                  {mission.locationName}, {mission.taluk} · Created {formatIstDateTime(mission.createdAtIso)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onLocateIncidentOnMap(mission.incidentId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10223B] border border-sky-400/25 text-xs text-cyan-200 hover:bg-[#163052]"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Show on Map
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <p className="text-slate-400">Assigned Team</p>
                <p className="text-slate-100 font-medium mt-0.5 truncate">{mission.assignedTeam}</p>
              </div>
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <p className="text-slate-400">Teams / Boats</p>
                <p className="font-mono tabular-nums text-slate-100 mt-0.5">
                  {mission.requiredTeams} Teams · {mission.requiredBoats} Boats
                </p>
              </div>
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <p className="text-slate-400">Ambulances</p>
                <p className="font-mono tabular-nums text-slate-100 mt-0.5">
                  {mission.requiredAmbulances} units
                </p>
              </div>
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <p className="text-slate-400">Med / Rations</p>
                <p className="font-mono tabular-nums text-slate-100 mt-0.5">
                  {mission.medicalKitsRequired} / {mission.foodWaterPackets}
                </p>
              </div>
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <p className="text-slate-400">Shelter Cap.</p>
                <p className="font-mono tabular-nums text-slate-100 mt-0.5">
                  {mission.shelterCapacityNeeded} beds
                </p>
              </div>
              <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                <p className="text-slate-400">Est. Cost (INR)</p>
                <p className="font-mono tabular-nums text-cyan-300 mt-0.5">
                  {formatInr(mission.estimatedCostInr)}
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-300">
              <span className="text-slate-400">Road Access & Action:</span> {mission.roadAccessibility} —{" "}
              {mission.recommendedAction}
            </p>

            {/* Stage Selector Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-sky-400/10 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-slate-400 mr-1">Mission Stage:</span>
                {STAGES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={mission.stage === st}
                    onClick={() => handleStageChange(mission, st)}
                    className={`touch-target px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
                      mission.stage === st
                        ? "bg-cyan-500 text-slate-950 border-cyan-400 font-semibold"
                        : "bg-[#07111F] border-slate-700 text-slate-300 hover:border-cyan-400/40"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              {!mission.humanApproved && (
                <button
                  type="button"
                  onClick={() => handleStageChange(mission, "Approved")}
                  className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-medium hover:bg-emerald-500/25"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Approve Mission
                </button>
              )}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-10 text-center text-xs text-slate-300 space-y-2">
            <Navigation className="h-6 w-6 mx-auto text-slate-400" aria-hidden="true" />
            <p>No missions in "{stageFilter}" stage.</p>
          </div>
        )}
      </div>
    </div>
  );
}
