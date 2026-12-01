import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Clock,
  Crosshair,
  Layers,
  Minus,
  Plus,
  Radar,
  RotateCcw,
  Search,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { SAR_OPTICAL_EXPLANATIONS } from "../data/cuddaloreConstants";
import {
  CUDDALORE_BOUNDS,
  CUDDALORE_HUBS,
  SEED_FLOOD_ZONES,
  SEED_INFRASTRUCTURE,
} from "../data/cuddaloreSeed";
import {
  DisasterIncident,
  DisasterType,
  Language,
  MapInfrastructureAsset,
  ModuleId,
  Severity,
} from "../types/resq";
import { formatAreaSqKm } from "../utils/localization";
import { MapDetailInspector } from "./MapDetailInspector";
import { severityHexColor } from "./SeverityIndicator";

interface CuddaloreMapProps {
  incidents: DisasterIncident[];
  lang: Language;
  isOffline: boolean;
  focusedIncidentId?: string | null;
  onSelectIncident?: (incidentId: string) => void;
  onSendToAgents: (incidentId: string) => void;
  onNavigateModule: (module: ModuleId) => void;
  onManualCoordinatePick?: (lat: number, lng: number) => void;
}

type LayerKey =
  | "incidents"
  | "floodZones"
  | "hospitals"
  | "shelters"
  | "rescueTeams"
  | "criticalInfra"
  | "blockedRoads"
  | "coastalZones";

const DEFAULT_LAYERS: Record<LayerKey, boolean> = {
  incidents: true,
  floodZones: true,
  hospitals: true,
  shelters: true,
  rescueTeams: true,
  criticalInfra: true,
  blockedRoads: true,
  coastalZones: true,
};

const ASSET_META: Record<MapInfrastructureAsset["kind"], { label: string; color: string; short: string }> = {
  hospital: { label: "Hospitals (Illustrative)", color: "#38BDF8", short: "H" },
  shelter: { label: "Emergency Shelters (Illustrative)", color: "#10B981", short: "S" },
  rescue_team: { label: "Rescue Teams (Illustrative)", color: "#22D3EE", short: "R" },
  critical_infra: { label: "Critical Infrastructure", color: "#A855F7", short: "I" },
  blocked_road: { label: "Blocked Roads (Demo)", color: "#F97316", short: "!" },
  coastal_zone: { label: "High-Risk Coastal Sector", color: "#F43F5E", short: "C" },
};

function scalePolygonCoords(
  coords: [number, number][],
  temporalPct: number
): [number, number][] {
  if (coords.length === 0) return coords;
  const factor = 0.2 + (temporalPct / 100) * 0.95; // 0.2x pre-storm to 1.15x peak surge
  const centerLat = coords.reduce((s, [lat]) => s + lat, 0) / coords.length;
  const centerLng = coords.reduce((s, [, lng]) => s + lng, 0) / coords.length;
  return coords.map(([lat, lng]) => [
    centerLat + (lat - centerLat) * factor,
    centerLng + (lng - centerLng) * factor,
  ]);
}

export function CuddaloreMap({
  incidents,
  lang,
  isOffline,
  focusedIncidentId,
  onSendToAgents,
  onNavigateModule,
  onManualCoordinatePick,
}: CuddaloreMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [layers, setLayers] = useState<Record<LayerKey, boolean>>(DEFAULT_LAYERS);
  const [severityFilter, setSeverityFilter] = useState<Severity | "All">("All");
  const [typeFilter, setTypeFilter] = useState<DisasterType | "All">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [manualPickMode, setManualPickMode] = useState(false);
  const [pickedPoint, setPickedPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<DisasterIncident | null>(() =>
    focusedIncidentId ? incidents.find((i) => i.id === focusedIncidentId) ?? null : incidents[0] ?? null
  );
  const [selectedAsset, setSelectedAsset] = useState<MapInfrastructureAsset | null>(null);
  const [useOfflineSchematic, setUseOfflineSchematic] = useState<boolean>(isOffline);
  const [tileError, setTileError] = useState<boolean>(false);
  const [sensorMode, setSensorMode] = useState<"optical" | "sar">("optical");
  const [temporalPct, setTemporalPct] = useState<number>(75);

  useEffect(() => {
    setUseOfflineSchematic(isOffline);
  }, [isOffline]);

  useEffect(() => {
    if (focusedIncidentId) {
      const found = incidents.find((i) => i.id === focusedIncidentId);
      if (found) {
        setSelectedIncident(found);
        setSelectedAsset(null);
        if (leafletMapRef.current && !useOfflineSchematic) {
          leafletMapRef.current.setView([found.lat, found.lng], 13, { animate: false });
        }
      }
    }
  }, [focusedIncidentId, incidents, useOfflineSchematic]);

  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (severityFilter !== "All" && inc.severity !== severityFilter) return false;
      if (typeFilter !== "All" && inc.disasterType !== typeFilter) return false;
      if (
        q &&
        !inc.locality.toLowerCase().includes(q) &&
        !inc.taluk.toLowerCase().includes(q) &&
        !inc.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [incidents, severityFilter, typeFilter, searchQuery]);

  const filteredHubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CUDDALORE_HUBS;
    return CUDDALORE_HUBS.filter(
      (h) => h.name.toLowerCase().includes(q) || h.tamilName.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const temporalPhaseLabel =
    temporalPct < 25
      ? "Before Event (Dry Baseline)"
      : temporalPct < 65
      ? "Monsoon Onset (Partial Inundation)"
      : "After / Peak Storm Surge";

  // Initialize Leaflet map when online schematic is off
  useEffect(() => {
    if (useOfflineSchematic || !mapContainerRef.current) {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        layerGroupRef.current = null;
      }
      return;
    }

    if (leafletMapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [CUDDALORE_BOUNDS.centerLat, CUDDALORE_BOUNDS.centerLng],
      zoom: 10,
      zoomControl: false,
      minZoom: 9,
      maxZoom: 16,
    });

    const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors · Cuddalore Demo Overlay",
      maxZoom: 18,
    });

    let tileErrors = 0;
    tileLayer.on("tileerror", () => {
      tileErrors += 1;
      setTileError(true);
      if (tileErrors >= 4) {
        setUseOfflineSchematic(true);
      }
    });
    tileLayer.on("tileload", () => {
      setTileError(false);
    });

    tileLayer.addTo(map);
    const group = L.layerGroup().addTo(map);

    leafletMapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      leafletMapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [useOfflineSchematic]);

  // Handle manual map click for GPS-free location selection
  useEffect(() => {
    const map = leafletMapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (!manualPickMode) return;
      const lat = Number(e.latlng.lat.toFixed(5));
      const lng = Number(e.latlng.lng.toFixed(5));
      setPickedPoint({ lat, lng });
    };

    map.on("click", handleClick);
    return () => {
      map.off("click", handleClick);
    };
  }, [manualPickMode]);

  // Sync markers and overlays on Leaflet
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group || useOfflineSchematic) return;

    group.clearLayers();

    // District Hub reference labels
    for (const hub of filteredHubs) {
      const hubMarker = L.circleMarker([hub.lat, hub.lng], {
        radius: 5,
        color: "#38BDF8",
        weight: 1.5,
        fillColor: "#0EA5E9",
        fillOpacity: 0.45,
      });
      hubMarker.bindTooltip(`${hub.name} (${hub.tamilName})`, {
        permanent: false,
        direction: "top",
      });
      hubMarker.addTo(group);
    }

    // Flood Zones scaled by multi-temporal slider & SAR contrast
    if (layers.floodZones) {
      for (const fz of SEED_FLOOD_ZONES) {
        const col = sensorMode === "sar" ? "#22D3EE" : severityHexColor(fz.severity);
        const scaled = scalePolygonCoords(fz.coordinates, temporalPct);
        const poly = L.polygon(scaled, {
          color: col,
          weight: sensorMode === "sar" ? 2 : 1.5,
          fillColor: col,
          fillOpacity: sensorMode === "sar" ? 0.34 : 0.14 + (temporalPct / 100) * 0.18,
          dashArray: sensorMode === "sar" ? undefined : "4 4",
        });
        poly.bindTooltip(`${fz.name} · ${formatAreaSqKm(fz.estimatedAreaSqKm)} (${temporalPct}% surge)`);
        poly.addTo(group);
      }
    }

    // Infrastructure Assets
    for (const asset of SEED_INFRASTRUCTURE) {
      const show =
        (asset.kind === "hospital" && layers.hospitals) ||
        (asset.kind === "shelter" && layers.shelters) ||
        (asset.kind === "rescue_team" && layers.rescueTeams) ||
        (asset.kind === "critical_infra" && layers.criticalInfra) ||
        (asset.kind === "blocked_road" && layers.blockedRoads) ||
        (asset.kind === "coastal_zone" && layers.coastalZones);

      if (!show) continue;
      const meta = ASSET_META[asset.kind];
      const icon = L.divIcon({
        className: "",
        html: `<div style="width:24px;height:24px;border-radius:6px;background:#0C1A2E;border:2px solid ${meta.color};color:${meta.color};font-weight:700;font-size:11px;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.6);">${meta.short}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const marker = L.marker([asset.lat, asset.lng], {
        icon,
        keyboard: true,
        title: `${meta.label}: ${asset.name}`,
        alt: `${meta.label}: ${asset.name}`,
      });
      marker.on("click", () => {
        setSelectedAsset(asset);
        setSelectedIncident(null);
      });
      marker.addTo(group);
    }

    // Disaster Incident Markers
    if (layers.incidents) {
      for (const inc of filteredIncidents) {
        const col = severityHexColor(inc.severity);
        const isSelected = selectedIncident?.id === inc.id;
        const icon = L.divIcon({
          className: "",
          html: `<div style="width:${isSelected ? 22 : 16}px;height:${isSelected ? 22 : 16}px;border-radius:9999px;background:${col};border:2.5px solid #F8FAFC;box-shadow:0 0 0 4px ${col}33;"></div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        const marker = L.marker([inc.lat, inc.lng], {
          icon,
          keyboard: true,
          title: `${inc.severity} incident: ${inc.locality}`,
          alt: `${inc.severity} incident: ${inc.locality}`,
        });
        marker.on("click", () => {
          setSelectedIncident(inc);
          setSelectedAsset(null);
        });
        marker.addTo(group);
      }
    }

    // Manual Picked Marker
    if (pickedPoint) {
      const icon = L.divIcon({
        className: "",
        html: `<div style="width:22px;height:22px;border-radius:9999px;background:#06B6D4;border:3px solid #FFFFFF;box-shadow:0 0 12px rgba(6,182,212,0.8);"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      L.marker([pickedPoint.lat, pickedPoint.lng], {
        icon,
        title: "Selected manual GPS-free coordinate",
      }).addTo(group);
    }
  }, [
    filteredHubs,
    filteredIncidents,
    layers,
    pickedPoint,
    selectedIncident,
    sensorMode,
    temporalPct,
    useOfflineSchematic,
  ]);

  const handleResetMap = () => {
    setSeverityFilter("All");
    setTypeFilter("All");
    setSearchQuery("");
    setLayers(DEFAULT_LAYERS);
    setPickedPoint(null);
    setSensorMode("optical");
    setTemporalPct(75);
    if (leafletMapRef.current) {
      leafletMapRef.current.setView([CUDDALORE_BOUNDS.centerLat, CUDDALORE_BOUNDS.centerLng], 10);
    }
  };

  // Projection helper for Offline Schematic SVG Fallback
  const projectToSvg = (lat: number, lng: number) => {
    const xPct =
      ((lng - CUDDALORE_BOUNDS.minLng) / (CUDDALORE_BOUNDS.maxLng - CUDDALORE_BOUNDS.minLng)) * 740 + 30;
    const yPct =
      ((CUDDALORE_BOUNDS.maxLat - lat) / (CUDDALORE_BOUNDS.maxLat - CUDDALORE_BOUNDS.minLat)) * 460 + 30;
    return { x: Math.max(20, Math.min(780, xPct)), y: Math.max(20, Math.min(500, yPct)) };
  };

  const handleSvgSchematicClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!manualPickMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * 800;
    const relY = ((e.clientY - rect.top) / rect.height) * 520;
    const lng =
      CUDDALORE_BOUNDS.minLng +
      ((relX - 30) / 740) * (CUDDALORE_BOUNDS.maxLng - CUDDALORE_BOUNDS.minLng);
    const lat =
      CUDDALORE_BOUNDS.maxLat -
      ((relY - 30) / 460) * (CUDDALORE_BOUNDS.maxLat - CUDDALORE_BOUNDS.minLat);
    setPickedPoint({ lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) });
  };

  return (
    <div className="space-y-4">
      {/* Top Map Toolbar */}
      <section
        aria-label="Cuddalore Map Controls and Filters"
        className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              Cuddalore District Geospatial Intelligence
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              DEMO DATA · Click or press Enter on any incident or [H]/[S]/[R] pin to inspect details, or toggle Manual Location Select to pick GPS-free coordinates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setManualPickMode((prev) => !prev)}
              aria-pressed={manualPickMode}
              aria-label="Toggle manual GPS-free coordinate selection on map"
              title="Click directly on the Cuddalore map to set GPS-free coordinates"
              className={`touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                manualPickMode
                  ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                  : "bg-[#10223B] border-sky-400/20 text-slate-100 hover:border-cyan-400/50"
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              {manualPickMode ? "Click Map to Pick Point (Active)" : "Manual Location Select"}
            </button>

            <button
              type="button"
              onClick={() => setSensorMode((prev) => (prev === "optical" ? "sar" : "optical"))}
              aria-pressed={sensorMode === "sar"}
              aria-label="Toggle between Optical RGB and SAR floodwater radar layer"
              className={`touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                sensorMode === "sar"
                  ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                  : "bg-[#10223B] border-sky-400/20 text-slate-100 hover:border-cyan-400/50"
              }`}
            >
              <Radar className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              {sensorMode === "sar" ? "Sensor: SAR Radar (Simulated)" : "Sensor: Optical RGB"}
            </button>

            <button
              type="button"
              onClick={() => setUseOfflineSchematic((prev) => !prev)}
              aria-pressed={useOfflineSchematic}
              aria-label="Switch between OpenStreetMap tiles and offline Cuddalore vector schematic"
              title="Switch between live OpenStreetMap tiles and offline Cuddalore vector schematic"
              className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-sky-400/20 bg-[#10223B] text-slate-100 hover:border-cyan-400/40 transition-colors whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              {useOfflineSchematic ? "Switch to OSM Tile Map" : "Offline Schematic View"}
            </button>

            <button
              type="button"
              onClick={handleResetMap}
              aria-label="Reset map zoom, search, sensor mode, timeline, and filters"
              title="Reset map zoom, search, and severity/type filters"
              className="touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-sky-400/20 bg-[#10223B] text-slate-200 hover:text-white transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Map
            </button>
          </div>
        </div>

        {/* One-line SAR vs Optical explanation + Multi-temporal Before/After Slider */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-[#07111F] border border-sky-400/15 rounded-lg p-3 items-center">
          <div className="lg:col-span-6 text-xs text-slate-200 flex items-start gap-2">
            <Radar className="h-4 w-4 text-cyan-300 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <span className="font-semibold text-cyan-300">
                {sensorMode === "sar" ? "SAR Mode:" : "Optical Mode:"}
              </span>{" "}
              {SAR_OPTICAL_EXPLANATIONS[sensorMode]}
            </p>
          </div>

          <div className="lg:col-span-6 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-200 whitespace-nowrap">
              <Clock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <label htmlFor="map-temporal-slider" className="font-medium">
                Before / After (Simulated):
              </label>
            </div>
            <input
              id="map-temporal-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={temporalPct}
              onChange={(e) => setTemporalPct(Number(e.target.value))}
              aria-label="Multi-temporal before and after flood inundation slider"
              className="flex-1 accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono text-[11px] text-cyan-300 tabular-nums whitespace-nowrap">
              {temporalPct}% · {temporalPhaseLabel}
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Cuddalore locality or taluk..."
              aria-label="Search Cuddalore locality or taluk"
              className="touch-target w-full pl-9 pr-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as Severity | "All")}
            aria-label="Filter incidents by severity"
            className="touch-target px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Moderate">Moderate</option>
            <option value="Low">Low</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as DisasterType | "All")}
            aria-label="Filter incidents by disaster type"
            className="touch-target px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
          >
            <option value="All">All Disaster Types</option>
            <option value="Flood">Flood</option>
            <option value="Coastal Inundation">Coastal Inundation</option>
            <option value="Cyclone">Cyclone</option>
            <option value="Waterlogging">Waterlogging</option>
            <option value="Infrastructure Damage">Infrastructure Damage</option>
            <option value="Heavy Rainfall">Heavy Rainfall</option>
            <option value="Storm Surge">Storm Surge</option>
          </select>

          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/15 text-xs text-slate-200">
            <span>Showing Markers</span>
            <span className="font-mono tabular-nums font-semibold text-cyan-300">
              {filteredIncidents.length} / {incidents.length}
            </span>
          </div>
        </div>

        {/* Layer Toggles */}
        <div
          role="group"
          aria-label="Map overlay layer toggles"
          className="flex flex-wrap items-center gap-2 pt-1 border-t border-sky-400/10"
        >
          {(
            [
              ["incidents", "Incidents"],
              ["floodZones", "Flood Zones"],
              ["hospitals", "Hospitals (Demo)"],
              ["shelters", "Shelters (Demo)"],
              ["rescueTeams", "Rescue Teams"],
              ["criticalInfra", "Critical Infra"],
              ["blockedRoads", "Blocked Roads"],
              ["coastalZones", "Coastal Risk"],
            ] as [LayerKey, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={layers[key]}
              aria-label={`Toggle ${label} map layer`}
              onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
              className={`touch-target px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                layers[key]
                  ? "bg-cyan-500/15 border-cyan-400/40 text-cyan-200"
                  : "bg-[#07111F] border-slate-600 text-slate-300 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Main Map + Right Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 relative bg-[#0C1A2E] border border-sky-400/15 rounded-xl overflow-hidden min-h-[460px] flex flex-col">
          {(isOffline || tileError || useOfflineSchematic) && (
            <div
              role="status"
              aria-live="polite"
              className="bg-amber-500/10 border-b border-amber-500/25 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200"
            >
              <div className="flex items-center gap-2">
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                <span>
                  {tileError && !useOfflineSchematic
                    ? "OSM map tiles failed to load. You can switch to the offline coordinate schematic."
                    : "Offline / Schematic Fallback Active: Displaying local Cuddalore coordinate grid (OSM map tiles are not cached locally)."}
                </span>
              </div>
              {tileError && !useOfflineSchematic && (
                <button
                  type="button"
                  onClick={() => setUseOfflineSchematic(true)}
                  className="px-2.5 py-1 rounded bg-amber-400/20 border border-amber-400/40 text-amber-100 font-semibold hover:bg-amber-400/30"
                >
                  Use Offline Schematic
                </button>
              )}
            </div>
          )}

          <div
            className={`relative flex-1 min-h-[420px] ${
              sensorMode === "sar" ? "ring-1 ring-inset ring-cyan-400/30" : ""
            }`}
          >
            {!useOfflineSchematic ? (
              <div
                ref={mapContainerRef}
                aria-label="Interactive Cuddalore District Leaflet map"
                className={`w-full h-full min-h-[420px] z-0 ${
                  sensorMode === "sar" ? "grayscale contrast-125" : ""
                }`}
              />
            ) : (
              <svg
                viewBox="0 0 800 520"
                onClick={handleSvgSchematicClick}
                className={`w-full h-full min-h-[420px] ${
                  sensorMode === "sar" ? "bg-[#030A14]" : "bg-[#060E1B]"
                } ${manualPickMode ? "cursor-crosshair" : ""}`}
                role="img"
                aria-label={`Cuddalore District Offline Coordinate Schematic in ${sensorMode.toUpperCase()} mode showing ${filteredIncidents.length} incidents at ${temporalPct}% simulated flood progression`}
              >
                {/* Lat/Lng Grid */}
                {[100, 200, 300, 400].map((y) => (
                  <line key={`h-${y}`} x1="0" y1={y} x2="800" y2={y} stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
                ))}
                {[150, 300, 450, 600].map((x) => (
                  <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="520" stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
                ))}

                {/* Illustrative Bay of Bengal Shoreline */}
                <path
                  d="M 730 15 Q 710 150 695 270 T 675 510 L 800 510 L 800 15 Z"
                  fill={sensorMode === "sar" ? "rgba(34, 211, 238, 0.28)" : "rgba(14, 116, 144, 0.18)"}
                  stroke="rgba(34, 211, 238, 0.35)"
                  strokeWidth="1.5"
                />
                <text x="720" y="90" fill="#38BDF8" fontSize="11" fontWeight="600">
                  Bay of Bengal
                </text>

                {/* Flood Zones */}
                {layers.floodZones &&
                  SEED_FLOOD_ZONES.map((fz) => {
                    const scaled = scalePolygonCoords(fz.coordinates, temporalPct);
                    const pts = scaled
                      .map(([lat, lng]) => {
                        const p = projectToSvg(lat, lng);
                        return `${p.x},${p.y}`;
                      })
                      .join(" ");
                    const col = sensorMode === "sar" ? "#22D3EE" : severityHexColor(fz.severity);
                    return (
                      <polygon
                        key={fz.id}
                        points={pts}
                        fill={`${col}${sensorMode === "sar" ? "4D" : "33"}`}
                        stroke={col}
                        strokeDasharray={sensorMode === "sar" ? undefined : "4 4"}
                        strokeWidth="1.5"
                      />
                    );
                  })}

                {/* Hubs */}
                {filteredHubs.map((hub) => {
                  const p = projectToSvg(hub.lat, hub.lng);
                  return (
                    <g key={hub.id}>
                      <circle cx={p.x} cy={p.y} r="4" fill="#38BDF8" opacity="0.7" />
                      <text x={p.x + 8} y={p.y + 4} fill="#CBD5E1" fontSize="11" fontWeight="500">
                        {hub.name}
                      </text>
                    </g>
                  );
                })}

                {/* Infrastructure (keyboard navigable) */}
                {SEED_INFRASTRUCTURE.map((asset) => {
                  const show =
                    (asset.kind === "hospital" && layers.hospitals) ||
                    (asset.kind === "shelter" && layers.shelters) ||
                    (asset.kind === "rescue_team" && layers.rescueTeams) ||
                    (asset.kind === "critical_infra" && layers.criticalInfra) ||
                    (asset.kind === "blocked_road" && layers.blockedRoads) ||
                    (asset.kind === "coastal_zone" && layers.coastalZones);
                  if (!show) return null;
                  const p = projectToSvg(asset.lat, asset.lng);
                  const meta = ASSET_META[asset.kind];
                  return (
                    <g
                      key={asset.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`Inspect ${meta.label}: ${asset.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAsset(asset);
                        setSelectedIncident(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedAsset(asset);
                          setSelectedIncident(null);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <rect
                        x={p.x - 9}
                        y={p.y - 9}
                        width="18"
                        height="18"
                        rx="4"
                        fill="#0C1A2E"
                        stroke={meta.color}
                        strokeWidth="1.5"
                      />
                      <text
                        x={p.x}
                        y={p.y + 4}
                        textAnchor="middle"
                        fill={meta.color}
                        fontSize="10"
                        fontWeight="700"
                      >
                        {meta.short}
                      </text>
                    </g>
                  );
                })}

                {/* Incidents (keyboard navigable) */}
                {layers.incidents &&
                  filteredIncidents.map((inc) => {
                    const p = projectToSvg(inc.lat, inc.lng);
                    const col = severityHexColor(inc.severity);
                    return (
                      <g
                        key={inc.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`Inspect ${inc.severity} incident at ${inc.locality}: ${inc.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedIncident(inc);
                          setSelectedAsset(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedIncident(inc);
                            setSelectedAsset(null);
                          }
                        }}
                        className="cursor-pointer focus:outline-none"
                      >
                        <circle cx={p.x} cy={p.y} r="13" fill={`${col}33`} />
                        <circle cx={p.x} cy={p.y} r="7" fill={col} stroke="#FFFFFF" strokeWidth="2" />
                      </g>
                    );
                  })}

                {/* Manual Picked Point */}
                {pickedPoint && (() => {
                  const p = projectToSvg(pickedPoint.lat, pickedPoint.lng);
                  return <circle cx={p.x} cy={p.y} r="8" fill="#06B6D4" stroke="#FFFFFF" strokeWidth="2.5" />;
                })()}
              </svg>
            )}

            {/* Zoom Controls (when Leaflet active) */}
            {!useOfflineSchematic && (
              <div className="absolute top-3 right-3 z-[400] flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => leafletMapRef.current?.zoomIn()}
                  aria-label="Zoom in map"
                  className="touch-target p-2 rounded-lg bg-[#0C1A2E]/95 border border-sky-400/25 text-slate-100 hover:text-white shadow-lg"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => leafletMapRef.current?.zoomOut()}
                  aria-label="Zoom out map"
                  className="touch-target p-2 rounded-lg bg-[#0C1A2E]/95 border border-sky-400/25 text-slate-100 hover:text-white shadow-lg"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Manual Pick Banner */}
            {pickedPoint && (
              <div
                role="status"
                aria-live="polite"
                className="absolute bottom-3 left-3 z-[400] bg-[#0C1A2E]/95 border border-cyan-400/40 rounded-lg px-3.5 py-2.5 flex items-center gap-3 shadow-xl"
              >
                <div className="text-xs">
                  <p className="text-cyan-300 font-semibold">Manual GPS-Free Point Selected</p>
                  <p className="font-mono tabular-nums text-slate-100">
                    {pickedPoint.lat.toFixed(5)}° N, {pickedPoint.lng.toFixed(5)}° E
                  </p>
                </div>
                {onManualCoordinatePick && (
                  <button
                    type="button"
                    onClick={() => onManualCoordinatePick(pickedPoint.lat, pickedPoint.lng)}
                    className="touch-target px-2.5 py-1.5 rounded-md bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors"
                  >
                    Use in Georef
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPickedPoint(null)}
                  aria-label="Clear selected point"
                  className="touch-target p-1 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Accessible Legend (Colour + Symbol/Text) */}
          <div className="px-4 py-2.5 border-t border-sky-400/15 bg-[#091526] flex flex-wrap items-center gap-4 text-[11px] text-slate-200">
            <span className="font-semibold text-white">Legend:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" aria-hidden="true" /> [C] Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-500" aria-hidden="true" /> [Hi] High
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden="true" /> [M] Moderate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" /> [L] Low
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="text-sky-300 font-bold">[H]</span> Hospital
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="text-emerald-300 font-bold">[S]</span> Shelter
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="text-cyan-300 font-bold">[R]</span> Rescue Team
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="text-orange-300 font-bold">[!]</span> Blocked Road
            </span>
          </div>
        </div>

        {/* Extracted Inspector Component */}
        <MapDetailInspector
          selectedIncident={selectedIncident}
          selectedAsset={selectedAsset}
          assetMeta={ASSET_META}
          lang={lang}
          onSendToAgents={onSendToAgents}
          onNavigateModule={onNavigateModule}
        />
      </div>
    </div>
  );
}
