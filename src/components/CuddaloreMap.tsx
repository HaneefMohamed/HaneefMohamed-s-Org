import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Crosshair,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { formatAreaSqKm, formatIstDateTime, tDisaster } from "../utils/localization";
import { SeverityIndicator, severityHexColor } from "./SeverityIndicator";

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
          leafletMapRef.current.setView([found.lat, found.lng], 13, { animate: true });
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

    tileLayer.on("tileerror", () => {
      setTileError(true);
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

    // Flood Zones
    if (layers.floodZones) {
      for (const fz of SEED_FLOOD_ZONES) {
        const col = severityHexColor(fz.severity);
        const poly = L.polygon(fz.coordinates, {
          color: col,
          weight: 1.5,
          fillColor: col,
          fillOpacity: 0.22,
          dashArray: "4 4",
        });
        poly.bindTooltip(`${fz.name} · ${formatAreaSqKm(fz.estimatedAreaSqKm)}`);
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

      const marker = L.marker([asset.lat, asset.lng], { icon });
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
        const marker = L.marker([inc.lat, inc.lng], { icon });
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
      L.marker([pickedPoint.lat, pickedPoint.lng], { icon }).addTo(group);
    }
  }, [filteredHubs, filteredIncidents, layers, pickedPoint, selectedIncident, useOfflineSchematic]);

  const handleResetMap = () => {
    setSeverityFilter("All");
    setTypeFilter("All");
    setSearchQuery("");
    setLayers(DEFAULT_LAYERS);
    setPickedPoint(null);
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
      <div className="bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              Cuddalore District Geospatial Intelligence
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              DEMO DATA · Click any incident or [H]/[S]/[R] pin to inspect details, or toggle Manual Location Select to pick GPS-free coordinates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setManualPickMode((prev) => !prev)}
              title="Click directly on the Cuddalore map to set GPS-free coordinates"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                manualPickMode
                  ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                  : "bg-[#10223B] border-sky-400/20 text-slate-200 hover:border-cyan-400/50"
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {manualPickMode ? "Click Map to Pick Point (Active)" : "Manual Location Select"}
            </button>

            <button
              type="button"
              onClick={() => setUseOfflineSchematic((prev) => !prev)}
              title="Switch between live OpenStreetMap tiles and offline Cuddalore vector schematic"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-sky-400/20 bg-[#10223B] text-slate-200 hover:border-cyan-400/40 transition-colors whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5 text-cyan-400" />
              {useOfflineSchematic ? "Switch to OSM Tile Map" : "Offline Schematic View"}
            </button>

            <button
              type="button"
              onClick={handleResetMap}
              title="Reset map zoom, search, and severity/type filters"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-sky-400/20 bg-[#10223B] text-slate-300 hover:text-white transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Map
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Cuddalore locality or taluk..."
              aria-label="Search Cuddalore locality or taluk"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as Severity | "All")}
            aria-label="Filter incidents by severity"
            className="px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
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
            className="px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-xs text-slate-100 focus:outline-none focus:border-cyan-400"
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

          <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#07111F] border border-sky-400/15 text-xs text-slate-300">
            <span>Showing Markers</span>
            <span className="font-mono tabular-nums font-semibold text-cyan-300">
              {filteredIncidents.length} / {incidents.length}
            </span>
          </div>
        </div>

        {/* Layer Toggles */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-sky-400/10">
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
              onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                layers[key]
                  ? "bg-cyan-500/15 border-cyan-400/40 text-cyan-200"
                  : "bg-[#07111F] border-slate-700 text-slate-400 hover:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Map + Right Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 relative bg-[#0C1A2E] border border-sky-400/15 rounded-xl overflow-hidden min-h-[460px] flex flex-col">
          {(isOffline || tileError || useOfflineSchematic) && (
            <div className="bg-amber-500/10 border-b border-amber-500/25 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-amber-200">
              <div className="flex items-center gap-2">
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>
                  Offline / Schematic Fallback Active: Displaying local Cuddalore coordinate grid (OSM map tiles are not cached locally).
                </span>
              </div>
            </div>
          )}

          <div className="relative flex-1 min-h-[420px]">
            {!useOfflineSchematic ? (
              <div ref={mapContainerRef} className="w-full h-full min-h-[420px] z-0" />
            ) : (
              <svg
                viewBox="0 0 800 520"
                onClick={handleSvgSchematicClick}
                className={`w-full h-full min-h-[420px] bg-[#060E1B] ${manualPickMode ? "cursor-crosshair" : ""}`}
                role="img"
                aria-label="Cuddalore District Offline Coordinate Schematic"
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
                  fill="rgba(14, 116, 144, 0.18)"
                  stroke="rgba(34, 211, 238, 0.35)"
                  strokeWidth="1.5"
                />
                <text x="720" y="90" fill="#38BDF8" fontSize="11" fontWeight="600">
                  Bay of Bengal
                </text>

                {/* Flood Zones */}
                {layers.floodZones &&
                  SEED_FLOOD_ZONES.map((fz) => {
                    const pts = fz.coordinates
                      .map(([lat, lng]) => {
                        const p = projectToSvg(lat, lng);
                        return `${p.x},${p.y}`;
                      })
                      .join(" ");
                    const col = severityHexColor(fz.severity);
                    return (
                      <polygon
                        key={fz.id}
                        points={pts}
                        fill={`${col}33`}
                        stroke={col}
                        strokeDasharray="4 4"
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

                {/* Infrastructure */}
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
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedAsset(asset);
                        setSelectedIncident(null);
                      }}
                      className="cursor-pointer"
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

                {/* Incidents */}
                {layers.incidents &&
                  filteredIncidents.map((inc) => {
                    const p = projectToSvg(inc.lat, inc.lng);
                    const col = severityHexColor(inc.severity);
                    return (
                      <g
                        key={inc.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedIncident(inc);
                          setSelectedAsset(null);
                        }}
                        className="cursor-pointer"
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
                  className="p-2 rounded-lg bg-[#0C1A2E]/95 border border-sky-400/25 text-slate-200 hover:text-white shadow-lg"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => leafletMapRef.current?.zoomOut()}
                  aria-label="Zoom out map"
                  className="p-2 rounded-lg bg-[#0C1A2E]/95 border border-sky-400/25 text-slate-200 hover:text-white shadow-lg"
                >
                  <Minus className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Manual Pick Banner */}
            {pickedPoint && (
              <div className="absolute bottom-3 left-3 z-[400] bg-[#0C1A2E]/95 border border-cyan-400/40 rounded-lg px-3.5 py-2.5 flex items-center gap-3 shadow-xl">
                <div className="text-xs">
                  <p className="text-cyan-300 font-semibold">Manual GPS-Free Point Selected</p>
                  <p className="font-mono tabular-nums text-slate-200">
                    {pickedPoint.lat.toFixed(5)}° N, {pickedPoint.lng.toFixed(5)}° E
                  </p>
                </div>
                {onManualCoordinatePick && (
                  <button
                    type="button"
                    onClick={() => onManualCoordinatePick(pickedPoint.lat, pickedPoint.lng)}
                    className="px-2.5 py-1.5 rounded-md bg-cyan-500 text-slate-950 font-semibold text-xs hover:bg-cyan-400 transition-colors"
                  >
                    Use in Georef
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPickedPoint(null)}
                  aria-label="Clear selected point"
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Legend */}
          <div className="px-4 py-2.5 border-t border-sky-400/15 bg-[#091526] flex flex-wrap items-center gap-4 text-[11px] text-slate-300">
            <span className="font-semibold text-slate-200">Legend:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> High
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Moderate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Low
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="text-sky-400 font-bold">[H]</span> Hospital
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="text-emerald-400 font-bold">[S]</span> Shelter
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="text-cyan-400 font-bold">[R]</span> Rescue Team
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span className="text-orange-400 font-bold">[!]</span> Blocked Road
            </span>
          </div>
        </div>

        {/* Right Detail Panel */}
        <div className="xl:col-span-4 bg-[#0C1A2E] border border-sky-400/15 rounded-xl p-4 flex flex-col justify-between space-y-4">
          {selectedIncident ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <SeverityIndicator severity={selectedIncident.severity} lang={lang} />
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {selectedIncident.id.toUpperCase()} · {selectedIncident.isDemoData ? "DEMO DATA" : "USER ENTRY"}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-lg font-semibold text-white leading-snug">
                    {selectedIncident.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {selectedIncident.locality} · {selectedIncident.taluk} Taluk ·{" "}
                    {tDisaster(selectedIncident.disasterType, lang)}
                  </p>
                </div>

                {selectedIncident.imageUrl && (
                  <div className="rounded-lg overflow-hidden border border-sky-400/15 aspect-video bg-[#07111F]">
                    <img
                      src={selectedIncident.imageUrl}
                      alt={selectedIncident.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <dl className="grid grid-cols-2 gap-2.5 text-xs pt-1">
                  <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                    <dt className="text-slate-400">Coordinates (GPS-Free)</dt>
                    <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                      {selectedIncident.lat.toFixed(4)}°N, {selectedIncident.lng.toFixed(4)}°E
                    </dd>
                  </div>
                  <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                    <dt className="text-slate-400">Assessment Status</dt>
                    <dd className="text-slate-100 font-medium mt-0.5">{selectedIncident.verificationStatus}</dd>
                  </div>
                  <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                    <dt className="text-slate-400">Est. Affected</dt>
                    <dd className="font-mono tabular-nums text-slate-100 mt-0.5">
                      ~{selectedIncident.affectedPeopleEstimate} people
                    </dd>
                  </div>
                  <div className="bg-[#07111F] rounded-lg p-2.5 border border-sky-400/10">
                    <dt className="text-slate-400">Road Access</dt>
                    <dd className="text-slate-100 font-medium mt-0.5">{selectedIncident.roadAccessibility}</dd>
                  </div>
                </dl>

                <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10 space-y-1 text-xs">
                  <p className="text-slate-400 font-medium">Recommended Action</p>
                  <p className="text-slate-200 leading-relaxed">{selectedIncident.recommendedAction}</p>
                  <p className="text-slate-500 pt-1">
                    Source: {selectedIncident.georefSource} · {selectedIncident.groundControlRef} ·{" "}
                    {formatIstDateTime(selectedIncident.timestampIso)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-sky-400/15">
                <button
                  type="button"
                  onClick={() => onSendToAgents(selectedIncident.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Run 5-Agent AI
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateModule("missions")}
                  className="inline-flex items-center justify-center px-3 py-2.5 rounded-lg bg-[#10223B] hover:bg-[#163052] border border-sky-400/25 text-slate-100 font-medium text-xs transition-colors"
                >
                  Mission Planner
                </button>
              </div>
            </>
          ) : selectedAsset ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-cyan-300">
                  {ASSET_META[selectedAsset.kind].label}
                </span>
                <span className="text-xs text-amber-300 font-mono">DEMO PIN</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-white">{selectedAsset.name}</h2>
              <p className="text-xs text-slate-300">{selectedAsset.capacityOrStatus}</p>
              <div className="bg-[#07111F] rounded-lg p-3 border border-sky-400/10 text-xs space-y-1">
                <p className="text-slate-400">Taluk: {selectedAsset.taluk}</p>
                <p className="font-mono tabular-nums text-slate-200">
                  {selectedAsset.lat.toFixed(4)}° N, {selectedAsset.lng.toFixed(4)}° E
                </p>
                <p className="text-slate-500 pt-1">
                  Note: Illustrative demo pin only. Verify official district directory before operational dispatch.
                </p>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400 py-12 text-center">
              Click any marker on the Cuddalore map to inspect incident intelligence or infrastructure details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
