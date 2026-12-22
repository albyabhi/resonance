import { useState, useMemo, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  LayoutGrid,
  Search,
  ChevronRight,
  Trophy,
  CalendarDays,
  User,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "../AuthContext";
import { useCompetition } from "../../context/CompetitionContext";
import {
  roleConfig,
  normalizeRole,
  getCategorizedActions,
} from "./roleConfig";
import { Button } from "../ui/button";
import usePermission from "../../hooks/usePermission";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../ui/popover";
import { cn } from "../../lib/utils";

export default function ModuleLauncher({ className = "" }) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef(null);

  const auth = useAuth();
  const { role = "guest" } = auth || {};
  const { permissions } = usePermission() || {};
  const comp = useCompetition();
  const { groupLabel = "House", groupLabelPlural = "Houses" } = comp || {};
  const navigate = useNavigate();
  const location = useLocation();

  const roleKey = normalizeRole(role);
  const cfg = roleConfig[roleKey] ?? roleConfig.viewer;
  const roleTitle = cfg.title || "Viewer";

  // Current active action slug from URL
  const currentSlug = useMemo(() => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts[0] === "dashboard" && parts[1]) {
      return parts[1];
    }
    return "";
  }, [location.pathname]);

  // Get categorized actions with dynamic terminology (staff filtered by modules)
  const categorizedActions = useMemo(() => {
    return getCategorizedActions(roleKey, groupLabel, groupLabelPlural, permissions);
  }, [roleKey, groupLabel, groupLabelPlural, permissions]);

  // Filter categories and actions based on search query
  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categorizedActions;
    const q = searchQuery.toLowerCase().trim();

    return categorizedActions
      .map((cat) => {
        const matchesCategory =
          cat.label.toLowerCase().includes(q) ||
          cat.description.toLowerCase().includes(q);

        const matchedActions = cat.actions.filter(
          (act) =>
            act.dynamicLabel.toLowerCase().includes(q) ||
            (act.description && act.description.toLowerCase().includes(q))
        );

        if (matchesCategory) {
          return cat;
        }

        if (matchedActions.length > 0) {
          return {
            ...cat,
            actions: matchedActions,
          };
        }

        return null;
      })
      .filter(Boolean);
  }, [categorizedActions, searchQuery]);

  const totalActions = useMemo(() => {
    return categorizedActions.reduce((acc, cat) => acc + cat.actions.length, 0);
  }, [categorizedActions]);

  // Focus search input when popover opens
  useEffect(() => {
    if (open) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    } else {
      setSearchQuery("");
    }
  }, [open]);

  const handleModuleClick = (path) => {
    setOpen(false);
    navigate(path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleQuickSection = (sectionId) => {
    setOpen(false);
    navigate("/dashboard");
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 150);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant={open ? "secondary" : "outline"}
          size="icon"
          className={cn(
            "relative rounded-full transition-all duration-200 cursor-pointer",
            open
              ? "bg-primary/10 text-primary border-primary/40 ring-2 ring-primary/20"
              : "hover:bg-muted text-foreground/80 hover:text-foreground",
            className
          )}
          title="App Modules Launcher (4-Square Menu)"
          aria-label="Toggle modules launcher"
          aria-expanded={open}
        >
          <LayoutGrid className="h-4 w-4 sm:h-5 sm:w-5 transition-transform duration-200 group-hover:scale-105" />
          {totalActions > 0 && (
            <span
              className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white shadow-sm"
              style={{ backgroundColor: "var(--primary)" }}
            >
              {totalActions}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-[calc(100vw-2rem)] sm:w-[480px] md:w-[560px] p-0 shadow-2xl rounded-2xl border overflow-hidden backdrop-blur-xl"
        style={{
          backgroundColor: "var(--card)",
          borderColor: "var(--border)",
          color: "var(--card-foreground)",
        }}
      >
        {/* Launcher Header */}
        <div
          className="p-4 sm:p-5 border-b flex flex-col gap-3"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--muted)/40",
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl font-bold shadow-xs"
                style={{
                  backgroundColor: "var(--primary)/15",
                  color: "var(--primary)",
                }}
              >
                <LayoutGrid className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-foreground flex items-center gap-2">
                  <span>Modules & Workspace</span>
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                    style={{
                      borderColor: "var(--primary)/30",
                      backgroundColor: "var(--primary)/10",
                      color: "var(--primary)",
                    }}
                  >
                    {roleTitle}
                  </span>
                </h3>
                <p className="text-xs text-muted-foreground line-clamp-1">
                  {totalActions} active {totalActions === 1 ? "module" : "modules"} assigned to your role
                </p>
              </div>
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full text-muted-foreground hover:text-foreground"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          {/* Quick Search */}
          {totalActions > 4 && (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search assigned modules..."
                className="w-full h-9 pl-9 pr-8 text-xs rounded-lg border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                style={{ borderColor: "var(--border)" }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
                >
                  Clear
                </button>
              )}
            </div>
          )}
        </div>

        {/* Modules Body (Categorized) */}
        <div className="max-h-[62vh] overflow-y-auto p-4 sm:p-5 space-y-6">
          {filteredCategories.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              {searchQuery ? (
                <>No modules matching "{searchQuery}"</>
              ) : (
                <div className="space-y-3">
                  <p className="font-medium text-foreground">No specific admin modules assigned</p>
                  <p className="text-xs">
                    Your role has viewer access. You can explore public leaderboards and event timelines below.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickSection("standings")}
                      className="rounded-lg text-xs"
                    >
                      <Trophy className="h-3.5 w-3.5 mr-1.5" /> Standings
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickSection("events")}
                      className="rounded-lg text-xs"
                    >
                      <CalendarDays className="h-3.5 w-3.5 mr-1.5" /> Events
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            filteredCategories.map((category) => (
              <div key={category.id} className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {category.label}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-muted text-muted-foreground font-medium">
                      {category.actions.length}
                    </span>
                  </div>
                  {category.description && (
                    <span className="text-[10px] text-muted-foreground hidden sm:inline">
                      {category.description}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {category.actions.map((act) => {
                    const Icon = act.icon || Sparkles;
                    const isActive = currentSlug === act.slug;

                    return (
                      <button
                        key={act.label}
                        type="button"
                        onClick={() => handleModuleClick(act.path)}
                        className={cn(
                          "group flex items-start gap-3 p-2.5 rounded-xl border text-left transition-all duration-200 cursor-pointer",
                          isActive
                            ? "bg-primary/10 border-primary/40 text-foreground ring-1 ring-primary/30"
                            : "bg-card hover:bg-muted/60 border-border hover:border-border/80 text-card-foreground"
                        )}
                      >
                        <div
                          className={cn(
                            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors mt-0.5",
                            isActive
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-muted/80 text-foreground group-hover:bg-primary/15 group-hover:text-primary group-hover:border-primary/20 border-border"
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate text-foreground group-hover:text-primary transition-colors">
                              {act.dynamicLabel}
                            </span>
                            <ChevronRight className="h-3 w-3 shrink-0 opacity-0 group-hover:opacity-70 transition-opacity" />
                          </div>
                          {act.description && (
                            <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5 leading-tight">
                              {act.description}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Launcher Footer */}
        <div
          className="p-3 sm:px-5 sm:py-3.5 border-t flex items-center justify-between text-xs"
          style={{
            borderColor: "var(--border)",
            backgroundColor: "var(--muted)/30",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate("/dashboard");
            }}
            className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <span>Dashboard Overview</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate("/dashboard/profile");
            }}
            className="text-xs font-semibold text-primary hover:underline transition-colors flex items-center gap-1 cursor-pointer"
          >
            <User className="h-3.5 w-3.5" />
            <span>Profile & Settings</span>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
