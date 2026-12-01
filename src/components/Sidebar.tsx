import {
  Activity,
  BookmarkCheck,
  Bot,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FileBarChart2,
  HelpCircle,
  LayoutDashboard,
  ListChecks,
  Map as MapIcon,
  Navigation,
  Package,
  ScanEye,
  Settings,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { Language, ModuleId } from "../types/resq";
import { t, tNav } from "../utils/localization";

interface SidebarProps {
  activeModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  lang: Language;
  pendingApprovalCount: number;
  savedCount: number;
}

const NAV_GROUPS: {
  heading: string;
  items: { id: ModuleId; icon: typeof LayoutDashboard; tip: string }[];
}[] = [
  {
    heading: "Operations",
    items: [
      { id: "dashboard", icon: LayoutDashboard, tip: "Overview, alerts, and next steps" },
      { id: "quickstart", icon: Sparkles, tip: "7-step guided disaster assessment" },
      { id: "map", icon: MapIcon, tip: "Cuddalore interactive map & layers" },
      { id: "incidents", icon: ListChecks, tip: "Create, edit, and view incident timelines" },
    ],
  },
  {
    heading: "AI & Assessments",
    items: [
      { id: "vision", icon: ScanEye, tip: "Analyze disaster photos or video" },
      { id: "damage", icon: ShieldAlert, tip: "Review and verify damage severity" },
      { id: "georef", icon: Crosshair, tip: "Pin locations manually without GPS" },
      { id: "agents", icon: Bot, tip: "5-Agent AI reasoning & approval" },
      { id: "saved", icon: BookmarkCheck, tip: "Saved assessment snapshots" },
    ],
  },
  {
    heading: "Response & Admin",
    items: [
      { id: "missions", icon: Navigation, tip: "Approve and track rescue missions" },
      { id: "resources", icon: Package, tip: "Boats, ambulances, kits & shelters" },
      { id: "monitoring", icon: Activity, tip: "Alerts, rain & coastal advisories" },
      { id: "reports", icon: FileBarChart2, tip: "Export PDF, CSV & GeoJSON reports" },
      { id: "help", icon: HelpCircle, tip: "How to use every RESQ-AI module" },
      { id: "settings", icon: Settings, tip: "Language, offline demo & reset" },
    ],
  },
];

export function Sidebar({
  activeModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  lang,
  pendingApprovalCount,
  savedCount,
}: SidebarProps) {
  const renderNavList = (isMobile = false) => (
    <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="Primary Navigation">
      {NAV_GROUPS.map((group) => (
        <div key={group.heading} className="space-y-1">
          {(!collapsed || isMobile) && (
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              {group.heading}
            </p>
          )}
          {group.items.map(({ id, icon: Icon, tip }) => {
            const isActive = activeModule === id;
            const label = tNav(id, lang);
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectModule(id);
                  if (isMobile) onCloseMobile();
                }}
                title={collapsed && !isMobile ? `${label} — ${tip}` : tip}
                aria-current={isActive ? "page" : undefined}
                className={`touch-target w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isActive
                    ? "bg-cyan-500/15 text-cyan-200 border border-cyan-400/30"
                    : id === "quickstart"
                    ? "text-cyan-200 bg-cyan-500/5 hover:bg-cyan-500/15 border border-cyan-400/15"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/60 border border-transparent"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive || id === "quickstart" ? "text-cyan-400" : "text-slate-400"
                  }`}
                  aria-hidden="true"
                />
                {(!collapsed || isMobile) && (
                  <>
                    <span className="truncate flex-1 text-left">{label}</span>
                    {id === "missions" && pendingApprovalCount > 0 && (
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-orange-300 bg-orange-500/15 border border-orange-500/30 px-1.5 py-0.5 rounded">
                        {pendingApprovalCount}
                      </span>
                    )}
                    {id === "saved" && savedCount > 0 && (
                      <span className="font-mono tabular-nums text-[11px] text-slate-400">
                        {savedCount}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#0A1628] border-r border-sky-400/15 transition-[width] duration-200 ${
          collapsed ? "w-[72px]" : "w-[258px]"
        }`}
      >
        <div className="flex items-center justify-between px-3.5 py-3 border-b border-sky-400/10">
          {!collapsed ? (
            <span className="text-xs font-medium tracking-wide text-slate-400 truncate">
              {t("gpsFreeBadge", lang)}
            </span>
          ) : (
            <span className="sr-only">{t("gpsFreeBadge", lang)}</span>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {renderNavList(false)}
        {!collapsed && (
          <div className="p-3.5 border-t border-sky-400/10 text-xs text-slate-400 space-y-1">
            <p className="font-medium text-slate-200">Cuddalore Ops Sector</p>
            <p className="leading-relaxed text-slate-400">
              Zero device GPS tracking. All coordinates manually verified.
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full bg-[#0A1628] border-r border-sky-400/20 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-sky-400/15">
              <span className="font-display font-bold text-base text-white">RESQ-AI Navigation</span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="touch-target p-2 rounded-md text-slate-200 hover:text-white hover:bg-slate-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {renderNavList(true)}
          </aside>
        </div>
      )}
    </>
  );
}
