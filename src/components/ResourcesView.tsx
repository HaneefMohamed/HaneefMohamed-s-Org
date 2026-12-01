import { Plus } from "lucide-react";
import { useState } from "react";
import { CUDDALORE_HUBS } from "../data/cuddaloreSeed";
import { RescueMission, RescueResource, ResourceCategory } from "../types/resq";
import { sanitizeTextInput } from "../utils/security";

interface ResourcesViewProps {
  resources: RescueResource[];
  missions: RescueMission[];
  onAddResource: (resource: RescueResource) => void;
  onUpdateResource: (resource: RescueResource) => void;
}

const CATEGORIES: ResourceCategory[] = [
  "Ambulances",
  "Rescue Boats",
  "Rescue Teams",
  "Medical Kits",
  "Food Supplies",
  "Drinking Water",
  "Temporary Shelters",
  "Emergency Vehicles",
];

export function ResourcesView({
  resources,
  missions,
  onAddResource,
  onUpdateResource,
}: ResourcesViewProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ResourceCategory>("Ambulances");
  const [totalQty, setTotalQty] = useState("4");
  const [unit, setUnit] = useState("units");
  const [location, setLocation] = useState(CUDDALORE_HUBS[0].name);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const safeName = sanitizeTextInput(name, 120);
    if (!safeName) return;
    const newRes: RescueResource = {
      id: `res-${Date.now()}`,
      name: safeName,
      category,
      totalQuantity: Math.min(10000, Math.max(1, Math.round(Number(totalQty) || 1))),
      deployedQuantity: 0,
      unit: sanitizeTextInput(unit, 32) || "units",
      location,
      status: "Available",
      isDemoData: false,
    };
    onAddResource(newRes);
    setName("");
    setShowAdd(false);
    setStatusMessage(`Added resource pool "${newRes.name}" (${newRes.totalQuantity} ${newRes.unit}).`);
  };

  const adjustDeployed = (res: RescueResource, delta: number) => {
    const nextDeployed = Math.max(0, Math.min(res.totalQuantity, res.deployedQuantity + delta));
    const status: RescueResource["status"] =
      nextDeployed === 0
        ? "Available"
        : nextDeployed >= res.totalQuantity
        ? "Fully Deployed"
        : "Partially Deployed";
    onUpdateResource({
      ...res,
      deployedQuantity: nextDeployed,
      status,
    });
    setStatusMessage(
      `${delta > 0 ? "Deployed" : "Recalled"} 1 unit of ${res.name} (${nextDeployed}/${res.totalQuantity} deployed).`
    );
  };

  const assignMission = (res: RescueResource, missionId: string) => {
    onUpdateResource({
      ...res,
      assignedMissionId: missionId || undefined,
    });
    setStatusMessage(
      missionId ? `Assigned ${res.name} to selected rescue mission.` : `Cleared mission assignment for ${res.name}.`
    );
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-white">Emergency Resource Management</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            DEMO INVENTORY · Live quantities sync directly with Agent 4 Resource Allocation checks
          </p>
        </div>

        <button
          type="button"
          aria-expanded={showAdd}
          onClick={() => setShowAdd((p) => !p)}
          className="touch-target inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {showAdd ? "Cancel" : "Add Resource Pool"}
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

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-[#0C1A2E] border border-cyan-400/30 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs items-end"
        >
          <div className="lg:col-span-2">
            <label htmlFor="res-name" className="block text-slate-300 mb-1">
              Resource Name *
            </label>
            <input
              id="res-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Portable Dewatering Pumps (Panruti)"
              className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="res-cat" className="block text-slate-300 mb-1">
              Category
            </label>
            <select
              id="res-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as ResourceCategory)}
              className="w-full px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="res-qty" className="block text-slate-300 mb-1">
              Quantity & Location
            </label>
            <div className="flex gap-2">
              <input
                id="res-qty"
                type="number"
                min={1}
                value={totalQty}
                onChange={(e) => setTotalQty(e.target.value)}
                className="w-20 px-2 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 font-mono text-slate-100"
              />
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                aria-label="Resource staging location"
                className="flex-1 px-2 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-100"
              >
                {CUDDALORE_HUBS.map((h) => (
                  <option key={h.id} value={h.name}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <button
              type="submit"
              className="w-full px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold"
            >
              Save Resource
            </button>
          </div>
        </form>
      )}

      {/* Inventory Table */}
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-sky-400/15 bg-[#091526] text-slate-400">
                <th className="py-3 px-4 font-medium">Resource & Category</th>
                <th className="py-3 px-3 font-medium">Staging Location</th>
                <th className="py-3 px-3 font-medium text-right">Available</th>
                <th className="py-3 px-3 font-medium text-right">Deployed</th>
                <th className="py-3 px-3 font-medium text-right">Remaining</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 px-3 font-medium">Assigned Mission</th>
                <th className="py-3 px-4 font-medium text-right">Deploy / Recall</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-400/10">
              {resources.map((res) => {
                const remaining = Math.max(0, res.totalQuantity - res.deployedQuantity);
                return (
                  <tr key={res.id} className="hover:bg-slate-800/35">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-white">{res.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {res.category} · {res.isDemoData ? "DEMO INVENTORY" : "USER ENTRY"}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-slate-300">{res.location}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200">
                      {res.totalQuantity} {res.unit}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-orange-300">
                      {res.deployedQuantity}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-emerald-300">
                      {remaining}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`font-medium ${
                          res.status === "Available"
                            ? "text-emerald-400"
                            : res.status === "Fully Deployed"
                            ? "text-red-400"
                            : "text-amber-300"
                        }`}
                      >
                        {res.status}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={res.assignedMissionId ?? ""}
                        onChange={(e) => assignMission(res, e.target.value)}
                        aria-label={`Assign mission for ${res.name}`}
                        className="px-2 py-1 rounded bg-[#07111F] border border-sky-400/20 text-[11px] text-slate-200"
                      >
                        <option value="">Unassigned</option>
                        {missions.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.code} ({m.taluk})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustDeployed(res, -1)}
                          disabled={res.deployedQuantity <= 0}
                          aria-label={`Recall 1 unit of ${res.name}`}
                          className="touch-target px-2 py-1 rounded bg-[#10223B] border border-sky-400/20 text-slate-200 hover:bg-[#163052] disabled:opacity-40"
                        >
                          Recall 1
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustDeployed(res, 1)}
                          disabled={remaining <= 0}
                          aria-label={`Deploy 1 unit of ${res.name}`}
                          className="touch-target px-2 py-1 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-40"
                        >
                          Deploy 1
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
