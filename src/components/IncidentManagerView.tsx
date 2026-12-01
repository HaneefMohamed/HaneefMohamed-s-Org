import { Bot, Clock, Edit3, MapPin, Plus, Search, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CUDDALORE_HUBS } from "../data/cuddaloreSeed";
import {
  DisasterIncident,
  DisasterType,
  Language,
  Severity,
  VerificationStatus,
} from "../types/resq";
import { formatIstDateTime } from "../utils/localization";
import { sanitizeTextInput } from "../utils/security";
import { SeverityIndicator } from "./SeverityIndicator";

interface IncidentManagerViewProps {
  lang: Language;
  incidents: DisasterIncident[];
  focusedIncidentId?: string | null;
  onSaveIncident: (incident: DisasterIncident) => void;
  onUpdateIncident: (incident: DisasterIncident) => void;
  onLocateOnMap: (incidentId: string) => void;
  onSendToAgents: (incidentId: string) => void;
}

export function IncidentManagerView({
  lang,
  incidents,
  focusedIncidentId,
  onSaveIncident,
  onUpdateIncident,
  onLocateOnMap,
  onSendToAgents,
}: IncidentManagerViewProps) {
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState<Severity | "All">("All");
  const [statusFilter, setStatusFilter] = useState<VerificationStatus | "All">("All");
  const [selectedId, setSelectedId] = useState<string>(focusedIncidentId || incidents[0]?.id || "");
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);

  // Form fields for create / edit
  const [formTitle, setFormTitle] = useState("");
  const [formLocality, setFormLocality] = useState("");
  const [formTaluk, setFormTaluk] = useState("Cuddalore");
  const [formType, setFormType] = useState<DisasterType>("Flood");
  const [formSeverity, setFormSeverity] = useState<Severity>("High");
  const [formAffected, setFormAffected] = useState("40");
  const [formAction, setFormAction] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (focusedIncidentId) setSelectedId(focusedIncidentId);
  }, [focusedIncidentId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (severityFilter !== "All" && inc.severity !== severityFilter) return false;
      if (statusFilter !== "All" && inc.verificationStatus !== statusFilter) return false;
      if (
        q &&
        !inc.title.toLowerCase().includes(q) &&
        !inc.locality.toLowerCase().includes(q) &&
        !inc.taluk.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [incidents, search, severityFilter, statusFilter]);

  const selectedIncident =
    filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? incidents[0] ?? null;

  const startCreate = () => {
    setCreating(true);
    setEditing(false);
    setFormTitle("");
    setFormLocality("");
    setFormTaluk("Cuddalore");
    setFormType("Flood");
    setFormSeverity("High");
    setFormAffected("40");
    setFormAction("Dispatch field verification unit and inspect road clearance.");
    setFormError(null);
  };

  const startEdit = (inc: DisasterIncident) => {
    setEditing(true);
    setCreating(false);
    setFormTitle(inc.title);
    setFormLocality(inc.locality);
    setFormTaluk(inc.taluk);
    setFormType(inc.disasterType);
    setFormSeverity(inc.severity);
    setFormAffected(String(inc.affectedPeopleEstimate));
    setFormAction(inc.recommendedAction);
    setFormError(null);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const safeTitle = sanitizeTextInput(formTitle, 140);
    const safeLocality = sanitizeTextInput(formLocality, 120);
    const safeAction = sanitizeTextInput(formAction, 300);
    if (!safeTitle || !safeLocality) {
      setFormError("Please enter both an incident title and locality.");
      return;
    }

    const boundedAffected = Math.min(250000, Math.max(0, Math.round(Number(formAffected) || 0)));
    const hub = CUDDALORE_HUBS.find((h) => h.name === formTaluk) ?? CUDDALORE_HUBS[0];
    const nowIso = new Date().toISOString();

    if (creating) {
      const created: DisasterIncident = {
        id: `inc-${Date.now()}`,
        title: safeTitle,
        taluk: formTaluk,
        locality: safeLocality,
        lat: hub.lat,
        lng: hub.lng,
        disasterType: formType,
        severity: formSeverity,
        affectedPeopleEstimate: boundedAffected,
        affectedAreaSqKm: 0.6,
        floodDepthMeters: null,
        roadAccessibility: "Unknown",
        buildingDamageLevel: "Unknown",
        infrastructureImpact: "Operator-created record; awaiting visual/field verification.",
        coastalInundationRisk: formType === "Coastal Inundation" || formType === "Storm Surge",
        georefSource: "Verified Ground-Control Landmark",
        groundControlRef: `TN-CUD-${formTaluk.slice(0, 3).toUpperCase()}-HUB`,
        locationConfidence: "Medium",
        timestampIso: nowIso,
        verificationStatus: "Unverified",
        recommendedAction: safeAction || "Verify on ground and run Five-Agent analysis.",
        isDemoData: false,
        timeline: [
          {
            id: `tl-${Date.now()}`,
            timestampIso: nowIso,
            actor: "Duty Officer",
            action: "Incident Record Created",
            detail: `Created manually in Incident Manager (${formTaluk} Taluk).`,
          },
        ],
      };
      onSaveIncident(created);
      setSelectedId(created.id);
      setCreating(false);
      setStatusMessage(`Created incident "${created.title}".`);
    } else if (editing && selectedIncident) {
      const updated: DisasterIncident = {
        ...selectedIncident,
        title: safeTitle,
        locality: safeLocality,
        taluk: formTaluk,
        disasterType: formType,
        severity: formSeverity,
        affectedPeopleEstimate: boundedAffected,
        recommendedAction: safeAction,
        timeline: [
          ...(selectedIncident.timeline ?? []),
          {
            id: `tl-${Date.now()}`,
            timestampIso: nowIso,
            actor: "Duty Officer",
            action: "Incident Details Updated",
            detail: `Updated severity to ${formSeverity}, affected estimate ~${boundedAffected}.`,
          },
        ],
      };
      onUpdateIncident(updated);
      setEditing(false);
      setStatusMessage(`Updated incident "${updated.title}".`);
    }
  };

  // Build chronological timeline fallback for seeded incidents without explicit timeline entries
  const timelineEvents = useMemo(() => {
    if (!selectedIncident) return [];
    if (selectedIncident.timeline && selectedIncident.timeline.length > 0) {
      return selectedIncident.timeline;
    }
    return [
      {
        id: "tl-init",
        timestampIso: selectedIncident.timestampIso,
        actor: selectedIncident.georefSource,
        action: "Incident Logged (GPS-Free)",
        detail: `Anchored to ${selectedIncident.groundControlRef} (${selectedIncident.lat.toFixed(4)}°N, ${selectedIncident.lng.toFixed(4)}°E).`,
      },
      {
        id: "tl-status",
        timestampIso: selectedIncident.timestampIso,
        actor: selectedIncident.verifiedBy ?? "District Control Queue",
        action: `Verification: ${selectedIncident.verificationStatus}`,
        detail: selectedIncident.recommendedAction,
      },
    ];
  }, [selectedIncident]);

  return (
    <div className="space-y-4">
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              Incident Management & Chronological Timeline
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Create, edit, search, filter, and inspect the complete history of every Cuddalore disaster record.
            </p>
          </div>
          <button
            type="button"
            onClick={startCreate}
            className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Incident Record
          </button>
        </div>

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="bg-emerald-500/10 border border-emerald-400/35 rounded-lg px-3 py-2 text-xs text-emerald-200"
          >
            {statusMessage}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search incidents by title or locality..."
              aria-label="Search incidents"
              className="touch-target w-full pl-9 pr-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100 placeholder:text-slate-400"
            />
          </div>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as Severity | "All")}
            aria-label="Filter by severity"
            className="touch-target px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Moderate">Moderate</option>
            <option value="Low">Low</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as VerificationStatus | "All")}
            aria-label="Filter by verification status"
            className="touch-target px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100"
          >
            <option value="All">All Verification Statuses</option>
            <option value="Approved">Approved</option>
            <option value="Under Review">Under Review</option>
            <option value="Unverified">Unverified</option>
          </select>
        </div>
      </div>

      {/* Create / Edit Form */}
      {(creating || editing) && (
        <form
          onSubmit={handleSubmitForm}
          className="bg-[#0C1A2E] border border-cyan-400/35 rounded-xl p-4 space-y-3 text-xs"
        >
          <h2 className="font-display text-base font-semibold text-white">
            {creating ? "Create New Incident Record" : "Edit Incident Record"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="inc-title" className="block text-slate-300 mb-1">
                Incident Title *
              </label>
              <input
                id="inc-title"
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="inc-loc" className="block text-slate-300 mb-1">
                Locality *
              </label>
              <input
                id="inc-loc"
                type="text"
                value={formLocality}
                onChange={(e) => setFormLocality(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="inc-taluk" className="block text-slate-300 mb-1">
                Taluk Hub
              </label>
              <select
                id="inc-taluk"
                value={formTaluk}
                onChange={(e) => setFormTaluk(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              >
                {CUDDALORE_HUBS.map((h) => (
                  <option key={h.id} value={h.name}>
                    {h.name} ({h.tamilName})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="inc-type" className="block text-slate-300 mb-1">
                Disaster Type
              </label>
              <select
                id="inc-type"
                value={formType}
                onChange={(e) => setFormType(e.target.value as DisasterType)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              >
                <option value="Flood">Flood</option>
                <option value="Coastal Inundation">Coastal Inundation</option>
                <option value="Cyclone">Cyclone</option>
                <option value="Heavy Rainfall">Heavy Rainfall</option>
                <option value="Storm Surge">Storm Surge</option>
                <option value="Waterlogging">Waterlogging</option>
                <option value="Infrastructure Damage">Infrastructure Damage</option>
              </select>
            </div>
            <div>
              <label htmlFor="inc-sev" className="block text-slate-300 mb-1">
                Severity
              </label>
              <select
                id="inc-sev"
                value={formSeverity}
                onChange={(e) => setFormSeverity(e.target.value as Severity)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Moderate">Moderate</option>
                <option value="Low">Low</option>
                <option value="Unknown">Unknown</option>
              </select>
            </div>
            <div>
              <label htmlFor="inc-aff" className="block text-slate-300 mb-1">
                Est. People Affected
              </label>
              <input
                id="inc-aff"
                type="number"
                min={0}
                value={formAffected}
                onChange={(e) => setFormAffected(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="inc-act" className="block text-slate-300 mb-1">
              Recommended Action
            </label>
            <input
              id="inc-act"
              type="text"
              value={formAction}
              onChange={(e) => setFormAction(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
            />
          </div>

          {formError && (
            <p role="alert" className="text-red-300 font-medium">
              {formError}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="touch-target px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold"
            >
              {creating ? "Create Incident" : "Save Changes"}
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(false);
                setEditing(false);
              }}
              className="touch-target px-4 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-200"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Split Master-Detail View */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-3 space-y-2 max-h-[600px] overflow-y-auto">
          <p className="text-xs font-semibold text-slate-300 px-1">
            Incident Directory ({filtered.length})
          </p>
          {filtered.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No incidents match your filter.</p>
          ) : (
            filtered.map((inc) => {
              const active = selectedIncident?.id === inc.id;
              return (
                <button
                  key={inc.id}
                  type="button"
                  onClick={() => setSelectedId(inc.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors space-y-1.5 ${
                    active
                      ? "bg-cyan-500/10 border-cyan-400/45"
                      : "bg-[#07111F] border-sky-400/10 hover:border-sky-400/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <SeverityIndicator severity={inc.severity} lang={lang} compact />
                    <span className="text-[11px] text-slate-400">
                      {inc.taluk} · {inc.isDemoData ? "DEMO" : "USER"}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-white">{inc.title}</p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {inc.locality} · {inc.verificationStatus}
                  </p>
                </button>
              );
            })
          )}
        </div>

        <div className="xl:col-span-7 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-4">
          {selectedIncident ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs">
                    <SeverityIndicator severity={selectedIncident.severity} lang={lang} />
                    <span className="text-slate-300">{selectedIncident.disasterType}</span>
                    <span aria-hidden="true" className="text-slate-400">·</span>
                    <span className="text-emerald-300 font-medium">
                      {selectedIncident.verificationStatus}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-white">
                    {selectedIncident.title}
                  </h2>
                  <p className="text-xs text-slate-300">
                    {selectedIncident.locality}, {selectedIncident.taluk} ·{" "}
                    {selectedIncident.lat.toFixed(4)}°N, {selectedIncident.lng.toFixed(4)}°E
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(selectedIncident)}
                    className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10223B] border border-sky-400/20 text-xs text-slate-100 hover:bg-[#163052]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onLocateOnMap(selectedIncident.id)}
                    className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10223B] border border-sky-400/20 text-xs text-cyan-200 hover:bg-[#163052]"
                  >
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    Map
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToAgents(selectedIncident.id)}
                    className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400"
                  >
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                    Run 5-Agent AI
                  </button>
                </div>
              </div>

              <div className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 text-xs space-y-1">
                <p className="text-slate-300 font-medium">Recommended Response</p>
                <p className="text-slate-200 leading-relaxed">{selectedIncident.recommendedAction}</p>
              </div>

              {/* Chronological Incident Timeline */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Clock className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  <span>Incident Chronological Timeline</span>
                </div>
                <div className="space-y-2">
                  {timelineEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="bg-[#07111F] border border-sky-400/10 rounded-lg p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span className="inline-flex items-center gap-1 text-cyan-300 font-medium">
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          {ev.action}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatIstDateTime(ev.timestampIso)}
                        </span>
                      </div>
                      <p className="text-slate-200">{ev.detail}</p>
                      <p className="text-[11px] text-slate-400">Actor: {ev.actor}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-400 py-12 text-center">Select an incident to inspect.</p>
          )}
        </div>
      </div>
    </div>
  );
}
