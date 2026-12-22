import { useEffect, useMemo } from "react";
// eslint-disable-next-line no-unused-vars
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, LayoutDashboard, LogIn, LogOut, Trophy, CalendarDays, User, Shield, UserCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useCompetition } from "../../context/CompetitionContext";
import { roleConfig, normalizeRole, getUserActions, formatActionLabel } from "./roleConfig";
import usePermission from "../../hooks/usePermission";
import CompetitionSwitcher from "./CompetitionSwitcher";
import { Button } from "../ui/button";
import { cn } from "../../lib/utils";

const sectionNav = [
  { id: "home", label: "Dashboard", icon: LayoutDashboard },
  { id: "standings", label: "Standings", icon: Trophy },
  { id: "events", label: "Events", icon: CalendarDays },
];

const sidebarVariants = {
  expanded: { width: 260 },
  collapsed: { width: 80 },
};

function SidebarButton({ active = false, collapsed = false, label, icon, onClick, withArrow = false }) {
  const Icon = icon;
  return (
    <Button
      variant="ghost"
      onClick={onClick}
      title={collapsed ? label : undefined}
      className={cn(
        "group relative w-full justify-start transition-all duration-200",
        collapsed ? "px-0 justify-center h-11 w-11 mx-auto" : "px-3 gap-3 h-11",
        active ? "bg-muted text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
      )}
    >
      {active && (
        <motion.div
          layoutId="active-pill"
          className="absolute inset-0 rounded-lg -z-10"
          style={{ backgroundColor: "var(--muted)" }}
          transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
        />
      )}
      <Icon className={cn("h-5 w-5 shrink-0", active ? "text-foreground" : "")} />
      {!collapsed && <span className="flex-1 truncate text-sm font-medium">{label}</span>}
      {!collapsed && withArrow && (
        <ChevronRight className="h-4 w-4 opacity-40 group-hover:opacity-100 transition-opacity" />
      )}
    </Button>
  );
}

export default function Sidebar({
  open = false, onClose = () => {}, sidebarOpen = true,
  onActionClick = () => {}, activeAction = null,
  onSectionClick = () => {}, activeSection = "home",
}) {
  const { user, role, isAuthenticated, logout } = useAuth();
  const { permissions, hasModule } = usePermission();
  const { groupLabel, groupLabelPlural } = useCompetition();
  const navigate = useNavigate();

  const roleKey = normalizeRole(role);
  const cfg = roleConfig[roleKey] ?? roleConfig.viewer;
  const displayName = user?.name || "Guest";

  const visibleSections = useMemo(() =>
    sectionNav.filter((s) => {
      if (s.id === "home") return true;
      if (s.id === "standings") return hasModule("results.view") ?? Boolean(cfg.modules?.standings);
      if (s.id === "events") return hasModule("events.view") ?? Boolean(cfg.modules?.events);
      return true;
    }), [cfg.modules, hasModule]
  );

  const visibleActions = useMemo(() => {
    const actions = getUserActions(roleKey, permissions);
    return actions.map(action => ({
      ...action,
      label: formatActionLabel(action.label, groupLabel, groupLabelPlural)
    }));
  }, [roleKey, permissions, groupLabel, groupLabelPlural]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [open, onClose]);

  const SidebarContent = (isMobile = false) => {
    const collapsed = isMobile ? false : !sidebarOpen;
    const expanded = !collapsed;
    return (
    <div className="flex h-full flex-col" style={{ backgroundColor: "var(--sidebar)", borderRight: "1px solid var(--border)" }}>
      <div className="flex-1 overflow-y-auto py-6 space-y-8">
        <section>
          {expanded && (
            <p className="px-6 mb-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--muted-foreground)" }}>
              Menu
            </p>
          )}
          <div className={expanded ? "px-2" : "flex flex-col items-center gap-1"}>
            {visibleSections.map((s) => (
              <SidebarButton key={s.id} label={s.label} icon={s.icon}
                collapsed={collapsed} active={!activeAction && activeSection === s.id}
                onClick={() => { onSectionClick(s.id); onClose(); }} />
            ))}
            <SidebarButton label="Profile" icon={UserCircle} collapsed={collapsed}
              active={activeAction === "Profile"}
              onClick={() => { onActionClick("Profile"); onClose(); }} />
          </div>
        </section>

        <section>
          <CompetitionSwitcher collapsed={collapsed} onSwitched={onClose} />
        </section>

        {visibleActions.length > 0 && (
        <section>
          {expanded && (
            <p className="px-6 mb-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--muted-foreground)" }}>
              {roleKey === "house_captain" ? "Captain" : "Management"}
            </p>
          )}
            <div className={expanded ? "px-2" : "flex flex-col items-center gap-1"}>
              {visibleActions.map((a) => (
                <SidebarButton key={a.label} label={a.label} icon={a.icon}
                  withArrow={expanded} collapsed={collapsed}
                  active={activeAction === a.label}
                  onClick={() => { onActionClick(a.label); onClose(); }} />
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="p-4" style={{ borderTop: "1px solid var(--border)", backgroundColor: "var(--sidebar)" }}>
        <button
          type="button"
          title="Go to Profile"
          aria-label="Go to Profile"
          onClick={() => { onActionClick("Profile"); onClose(); }}
          className={cn(
            "flex w-full cursor-pointer items-center rounded-lg p-1 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            expanded ? "mb-3 gap-3" : "justify-center mb-3",
            activeAction === "Profile" && "bg-muted/60"
          )}
        >
          <div className="h-9 w-9 rounded-full flex items-center justify-center shrink-0 overflow-hidden" style={{ backgroundColor: "var(--muted)" }}>
            {user?.profile_image ? (
              <img src={user.profile_image} alt="Profile" className="h-full w-full object-cover" />
            ) : (
              <User className="h-5 w-5" style={{ color: "var(--muted-foreground)" }} />
            )}
          </div>
          {expanded && (
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold truncate leading-tight" style={{ color: "var(--card-foreground)" }}>{displayName}</p>
              <div className="flex items-center gap-1" style={{ color: "var(--muted-foreground)" }}>
                <Shield className="h-3 w-3" />
                <p className="text-[11px] truncate uppercase">{roleKey}</p>
              </div>
            </div>
          )}
        </button>

        <Button
          variant={expanded ? "default" : "ghost"}
          size={expanded ? "default" : "icon"}
          onClick={isAuthenticated ? logout : () => navigate("/login")}
          className="w-full"
        >
          {isAuthenticated ? <LogOut className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
          {expanded && <span>{isAuthenticated ? "Logout" : "Login"}</span>}
        </Button>
      </div>
    </div>
    );
  };

  return (
    <>
      <motion.aside initial={false} animate={sidebarOpen ? "expanded" : "collapsed"}
        variants={sidebarVariants}
        className="sticky top-0 hidden h-full shrink-0 md:block">
        {SidebarContent(false)}
      </motion.aside>
      <AnimatePresence>
        {open && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] backdrop-blur-sm md:hidden"
              style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
              onClick={onClose} />
            <motion.div initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 z-[70] w-full max-w-[280px] md:hidden">
              {SidebarContent(true)}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
