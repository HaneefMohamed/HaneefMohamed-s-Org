import {
  Bell,
  Check,
  Languages,
  Menu,
  Radio,
  Search,
  ShieldCheck,
  User,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppNotification,
  DisasterIncident,
  Language,
  ModuleId,
  RescueMission,
  RescueResource,
  SavedAssessment,
} from "../types/resq";
import { formatIstDate, formatIstTime, t } from "../utils/localization";
import { getGlobalSearchResults, GlobalSearchResult } from "../utils/resqEngine";
import { SeverityIndicator } from "./SeverityIndicator";

interface TopBarProps {
  lang: Language;
  onToggleLanguage: () => void;
  isOffline: boolean;
  aiConfigured: boolean;
  notifications: AppNotification[];
  incidents: DisasterIncident[];
  missions: RescueMission[];
  resources: RescueResource[];
  savedAssessments: SavedAssessment[];
  onMarkAllRead: () => void;
  onNavigateModule: (id: ModuleId) => void;
  onSelectSearchResult: (result: GlobalSearchResult) => void;
  onOpenMobileNav: () => void;
}

export function TopBar({
  lang,
  onToggleLanguage,
  isOffline,
  aiConfigured,
  notifications,
  incidents,
  missions,
  resources,
  savedAssessments,
  onMarkAllRead,
  onNavigateModule,
  onSelectSearchResult,
  onOpenMobileNav,
}: TopBarProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const searchResults = useMemo(
    () =>
      getGlobalSearchResults(searchQuery, {
        incidents,
        missions,
        resources,
        savedAssessments,
      }),
    [searchQuery, incidents, missions, resources, savedAssessments]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleChooseResult = (res: GlobalSearchResult) => {
    onSelectSearchResult(res);
    setSearchOpen(false);
    setMobileSearchOpen(false);
    setSearchQuery("");
  };

  return (
    <header className="sticky top-0 z-40 bg-[#081323]/95 backdrop-blur-md border-b border-sky-400/15">
      <div className="h-16 px-2 sm:px-5 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Left: Brand & Jurisdiction */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="touch-target lg:hidden inline-flex items-center justify-center p-2 rounded-lg text-slate-200 hover:text-white hover:bg-slate-800/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateModule("dashboard")}
            className="flex items-center gap-1.5 sm:gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg pr-0.5 sm:pr-1"
          >
            <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center shrink-0">
              <Radio className="h-4 w-4 sm:h-5 sm:w-5 text-cyan-300" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-sm sm:text-lg tracking-tight text-white whitespace-nowrap">
                  RESQ-AI
                </span>
                <span className="hidden sm:inline text-xs font-medium text-amber-300 whitespace-nowrap">
                  · {t("demoBadge", lang)}
                </span>
              </div>
              <p className="hidden xl:block text-[11px] text-slate-300 truncate">
                {t("appSubtitle", lang)}
              </p>
            </div>
          </button>
        </div>

        {/* Center-Left: Global Search (Desktop & Tablet) */}
        <div ref={searchRef} className="hidden md:block relative flex-1 max-w-md mx-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder={t("globalSearchPlaceholder", lang)}
              aria-label="Global search across incidents, locations, missions, resources, and reports"
              className="w-full pl-9 pr-8 py-1.5 rounded-lg bg-[#0D1E36] border border-sky-400/20 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSearchOpen(false);
                }}
                aria-label="Clear global search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {searchOpen && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-2 rounded-xl bg-[#0C1A2E] border border-sky-400/25 shadow-2xl p-2 z-50 max-h-80 overflow-y-auto">
              {searchResults.length === 0 ? (
                <p className="text-xs text-slate-400 p-3 text-center">
                  No matching Cuddalore incidents, locations, missions, resources, or assessments.
                </p>
              ) : (
                <div className="divide-y divide-sky-400/10">
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() => handleChooseResult(res)}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-800/60 transition-colors space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white truncate">{res.title}</span>
                        <span className="text-[10px] font-mono text-cyan-300 shrink-0">{res.kind}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">{res.subtitle}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Center-Right: IST Clock & Connectivity */}
        <div className="hidden 2xl:flex items-center gap-4 text-xs text-slate-300 shrink-0">
          <span aria-hidden="true" className="text-slate-400">|</span>

          <div className="flex items-center gap-1.5 font-mono tabular-nums">
            <span className="text-slate-300">IST</span>
            <span className="text-slate-100 font-medium">{formatIstDate(now)}</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-cyan-300 font-semibold">{formatIstTime(now, true)}</span>
          </div>

          <span aria-hidden="true" className="text-slate-400">|</span>

          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span className="text-slate-200">
              {aiConfigured && !isOffline ? "AI Vision Ready" : "Rule-Based Demo"}
            </span>
          </div>

          <span aria-hidden="true" className="text-slate-400">|</span>

          <div className="flex items-center gap-1.5">
            {isOffline ? (
              <>
                <WifiOff className="h-3.5 w-3.5 text-orange-400" aria-hidden="true" />
                <span className="text-orange-300 font-medium">{t("offline", lang)}</span>
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                <span className="text-emerald-300 font-medium">{t("online", lang)}</span>
              </>
            )}
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0 relative">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((p) => !p)}
            aria-label="Toggle search bar"
            aria-expanded={mobileSearchOpen}
            className="touch-target md:hidden inline-flex items-center justify-center p-2 rounded-lg border border-sky-400/20 bg-[#0D1E36] hover:bg-[#132947] text-slate-200"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleLanguage}
            aria-label={lang === "en" ? "Switch language to Tamil" : "Switch language to English"}
            className="touch-target inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg border border-sky-400/20 bg-[#0D1E36] hover:bg-[#132947] text-[11px] sm:text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Languages className="hidden sm:inline h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>{lang === "en" ? "தமிழ்" : "EN"}</span>
          </button>

          {/* Notifications / Emergency Alert Centre Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={notifOpen}
              className="touch-target relative inline-flex items-center justify-center p-2 rounded-lg border border-sky-400/20 bg-[#0D1E36] hover:bg-[#132947] text-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-red-500 text-[10px] font-mono font-bold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-80 sm:w-96 sm:max-w-none rounded-xl bg-[#0C1A2E] border border-sky-400/25 shadow-2xl p-3 z-50">
                <div className="flex items-center justify-between pb-2.5 border-b border-sky-400/15">
                  <h2 className="text-sm font-semibold text-white">Emergency Alerts (DEMO)</h2>
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:text-cyan-200"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark all read
                  </button>
                </div>
                <div className="mt-2 max-h-72 overflow-y-auto divide-y divide-sky-400/10">
                  {notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onNavigateModule(n.targetModule);
                        setNotifOpen(false);
                      }}
                      className={`w-full text-left py-2.5 px-2 rounded-lg hover:bg-slate-800/50 transition-colors ${
                        n.read ? "opacity-75" : ""
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <SeverityIndicator severity={n.severity} lang={lang} compact />
                        <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                          {formatIstTime(n.timestampIso)} IST
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-100">{n.title}</p>
                      <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{n.message}</p>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateModule("monitoring");
                    setNotifOpen(false);
                  }}
                  className="mt-2 w-full py-2 rounded-lg bg-[#07111F] hover:bg-slate-800/60 border border-sky-400/15 text-xs text-cyan-300 font-medium"
                >
                  Open Full Alert Centre →
                </button>
              </div>
            )}
          </div>

          {/* Duty Officer Profile */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-label="Duty Officer profile"
              aria-expanded={profileOpen}
              className="touch-target inline-flex items-center justify-center gap-2 px-2.5 py-1.5 rounded-lg border border-sky-400/20 bg-[#0D1E36] hover:bg-[#132947] text-xs font-medium text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <User className="h-4 w-4 sm:h-3.5 sm:w-3.5 text-cyan-400" aria-hidden="true" />
              <span className="hidden sm:inline whitespace-nowrap">Duty Officer</span>
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-[#0C1A2E] border border-sky-400/25 shadow-2xl p-3.5 z-50 text-xs space-y-2.5">
                <div>
                  <p className="font-semibold text-white">Cuddalore DEOC Console</p>
                  <p className="text-slate-400 mt-0.5">Role: Incident Commander (Demo Profile)</p>
                </div>
                <div className="border-t border-sky-400/15 pt-2 text-slate-300 space-y-1">
                  <p>Jurisdiction: Cuddalore District, TN</p>
                  <p>Location Mode: GPS-Free Manual / GCL</p>
                  <p className="font-mono text-slate-400 tabular-nums">
                    {formatIstDate(now)} · {formatIstTime(now)} IST
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateModule("help");
                      setProfileOpen(false);
                    }}
                    className="py-2 px-2 rounded-lg bg-[#07111F] border border-sky-400/20 text-slate-200 font-medium hover:bg-slate-800/60"
                  >
                    Help Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateModule("settings");
                      setProfileOpen(false);
                    }}
                    className="py-2 px-2 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 font-medium hover:bg-cyan-500/25"
                  >
                    Settings
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Mobile Global Search */}
      {mobileSearchOpen && (
        <div className="md:hidden px-3 pb-3 border-t border-sky-400/10 pt-2 relative">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("globalSearchPlaceholder", lang)}
              aria-label="Mobile global search"
              className="w-full pl-9 pr-8 py-2 rounded-lg bg-[#0D1E36] border border-sky-400/25 text-xs text-slate-100 placeholder:text-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear mobile search"
                className="touch-target absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          {searchQuery.trim().length > 0 && (
            <div className="mt-2 rounded-lg bg-[#0C1A2E] border border-sky-400/25 max-h-60 overflow-y-auto divide-y divide-sky-400/10">
              {searchResults.length === 0 ? (
                <p className="text-xs text-slate-400 p-3 text-center">No matches found.</p>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => handleChooseResult(res)}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-800/60"
                  >
                    <p className="font-semibold text-white">{res.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {res.kind} · {res.subtitle}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
