import { useCallback, useEffect, useMemo, useState } from "react";
import { KeyRound, RotateCcw, Save, ShieldAlert } from "lucide-react";
import { useAuth } from "../../AuthContext";
import { useCompetition } from "../../../context/CompetitionContext";
import { apiJson, API_ROUTES } from "../../../utils/apiClient";
import { cn } from "../../../lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Checkbox } from "../../ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL;

const CUSTOMIZABLE_ROLES = ["organizer", "event_coordinator", "judge"];
const ROLE_LABELS = {
  super_admin: "Super Admin",
  organizer: "Organizer",
  event_coordinator: "Event Coordinator",
  judge: "Judge",
  participant: "Participant",
  house_captain: "House Captain",
};
const CATEGORY_LABELS = {
  governance: "Governance & Admin",
  competitions: "Competitions & Venues",
  people: "Roster & Participants",
  scoring: "Scoring & Results",
  reports: "Reports & Intelligence",
};
const CATEGORY_ORDER = ["governance", "competitions", "people", "scoring", "reports"];
const ROLE_DEFAULT_VALUE = "__role_default__";

function findRoleDefaultTemplate(scopeTemplates, roleKey, scope, competitionId) {
  const matching = scopeTemplates.filter((t) => t.key === roleKey);
  if (scope === "competition" && competitionId) {
    return (
      matching.find((t) => String(t.competition_id || "") === String(competitionId)) ||
      matching.find((t) => !t.competition_id) ||
      null
    );
  }
  return matching.find((t) => !t.competition_id) || null;
}

function resolveBaseTemplate(templateId, scopeTemplates, roleKey, scope, competitionId) {
  if (templateId) {
    const chosen = scopeTemplates.find((t) => t._id === templateId);
    if (chosen) return chosen;
  }
  return findRoleDefaultTemplate(scopeTemplates, roleKey, scope, competitionId);
}

/**
 * Shared per-user custom privileges dialog.
 *
 * Edits one exact-scope MembershipAccess (active competition override or
 * organization default): base template + custom grants - custom revokes.
 * Platform-only modules are reserved for legacy super_admin memberships and
 * are shown disabled for the customizable staff roles.
 */
export default function UserPrivilegesDialog({
  open,
  onOpenChange,
  target,
  onSaved,
}) {
  const { token } = useAuth();
  const competitionCtx = useCompetition() || {};
  const { competition, competitionId } = competitionCtx;

  const membershipId = target?.membershipId || target?._id || "";
  const targetRole = String(target?.role || target?.membershipRole || "").toLowerCase();
  const targetName = target?.name || "Staff member";
  const targetEmail = target?.email || "";
  const customizable = CUSTOMIZABLE_ROLES.includes(targetRole);
  const canEdit = customizable;

  const [scope, setScope] = useState(() => (competitionId ? "competition" : "org"));
  const [catalog, setCatalog] = useState([]);
  const [platformModules, setPlatformModules] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState("");
  const [grants, setGrants] = useState([]);
  const [revokes, setRevokes] = useState([]);
  const [hasAccess, setHasAccess] = useState(false);
  const [effectiveFromServer, setEffectiveFromServer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dirty, setDirty] = useState(false);

  const apiCall = useCallback(
    async (endpoint, options = {}) => {
      if (!token) throw new Error("No auth token available");
      return apiJson(`${API_BASE_URL}${endpoint}`, {
        method: options.method || "GET",
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        body: options.body,
      });
    },
    [token]
  );

  useEffect(() => {
    if (!open || !membershipId || !token || !customizable) return undefined;
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      setError("");
      setNotice("");
      setDirty(false);
      try {
        const competitionScope = scope === "competition" && competitionId;
        const listParams = competitionScope ? { competition_id: competitionId } : {};
        const assignmentQuery = competitionScope
          ? `?competition_id=${encodeURIComponent(competitionId)}`
          : "";
        const [catRes, tplRes, assignRes] = await Promise.all([
          apiCall(API_ROUTES.ROLE_TEMPLATES.CATALOG),
          apiCall(API_ROUTES.ROLE_TEMPLATES.LIST(listParams)),
          apiCall(`${API_ROUTES.ROLE_TEMPLATES.ASSIGNMENT(membershipId)}${assignmentQuery}`),
        ]);
        if (cancelled) return;
        const modules = Array.isArray(catRes?.modules) ? catRes.modules : [];
        const platform = Array.isArray(catRes?.platformModules)
          ? catRes.platformModules
          : modules.filter((m) => m.platformOnly).map((m) => m.key);
        const platformSet = new Set(platform);
        const tpls = Array.isArray(tplRes?.templates) ? tplRes.templates : [];
        const scopeTpls = competitionScope
          ? tpls
          : tpls.filter((t) => !t.competition_id);
        const access = assignRes?.access || null;
        const rawTemplateId = access?.template_id || "";
        const validTemplateId = scopeTpls.some((t) => t._id === rawTemplateId)
          ? rawTemplateId
          : "";
        const baseTpl = resolveBaseTemplate(
          validTemplateId,
          scopeTpls,
          targetRole,
          scope,
          competitionId
        );
        const baseSet = new Set(baseTpl?.permissions || []);
        const rawGrants = Array.isArray(access?.custom_grants) ? access.custom_grants : [];
        const rawRevokes = Array.isArray(access?.custom_revokes) ? access.custom_revokes : [];
        // Keep only meaningful overrides relative to the base template:
        // grants are modules absent from the base; revokes are modules present
        // in the base. This keeps the matrix a true tri-state model.
        setCatalog(modules);
        setPlatformModules(platform);
        setTemplates(tpls);
        setTemplateId(validTemplateId);
        setGrants(
          rawGrants.filter((k) => !baseSet.has(k) && !platformSet.has(k))
        );
        setRevokes(
          rawRevokes.filter((k) => baseSet.has(k) && !platformSet.has(k))
        );
        setHasAccess(Boolean(access));
        setEffectiveFromServer(
          Array.isArray(assignRes?.effectivePermissions)
            ? assignRes.effectivePermissions
            : null
        );
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "Failed to load custom privileges");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [open, membershipId, token, customizable, targetRole, scope, competitionId, apiCall]);

  const platformSet = useMemo(() => new Set(platformModules), [platformModules]);

  const scopeTemplates = useMemo(
    () =>
      scope === "competition" && competitionId
        ? templates
        : templates.filter((t) => !t.competition_id),
    [templates, scope, competitionId]
  );

  const roleDefaultTemplate = useMemo(
    () =>
      findRoleDefaultTemplate(scopeTemplates, targetRole, scope, competitionId),
    [scopeTemplates, targetRole, scope, competitionId]
  );

  const selectedBaseTemplate = useMemo(() => {
    if (templateId) {
      return scopeTemplates.find((t) => t._id === templateId) || null;
    }
    return roleDefaultTemplate;
  }, [templateId, scopeTemplates, roleDefaultTemplate]);

  const baseSet = useMemo(
    () => new Set(selectedBaseTemplate?.permissions || []),
    [selectedBaseTemplate]
  );

  const customizableModules = useMemo(
    () =>
      catalog.filter(
        (m) => !m.platformOnly && !platformSet.has(m.key)
      ),
    [catalog, platformSet]
  );

  const effectiveSet = useMemo(() => {
    const result = new Set();
    for (const m of catalog) {
      if (m.platformOnly || platformSet.has(m.key)) continue;
      const enabled = baseSet.has(m.key)
        ? !revokes.includes(m.key)
        : grants.includes(m.key);
      if (enabled) result.add(m.key);
    }
    return result;
  }, [catalog, platformSet, baseSet, grants, revokes]);

  const grouped = useMemo(() => {
    const g = {};
    for (const m of catalog) (g[m.category || "other"] ||= []).push(m);
    return Object.entries(g).sort(([a], [b]) => {
      const ai = CATEGORY_ORDER.indexOf(a);
      const bi = CATEGORY_ORDER.indexOf(b);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  }, [catalog]);

  const changeScope = (next) => {
    if (next === scope || saving) return;
    if (next === "competition" && !competitionId) return;
    setLoading(true);
    setError("");
    setNotice("");
    setScope(next);
  };

  const handleTemplateChange = (value) => {
    const nextId = value === ROLE_DEFAULT_VALUE ? "" : value;
    const nextBase = new Set(
      resolveBaseTemplate(nextId, scopeTemplates, targetRole, scope, competitionId)
        ?.permissions || []
    );
    setTemplateId(nextId);
    setGrants((prev) => prev.filter((k) => !nextBase.has(k)));
    setRevokes((prev) => prev.filter((k) => nextBase.has(k)));
    setNotice("");
    setError("");
    setDirty(true);
  };

  const setModuleEffective = (mod, nextOn) => {
    const key = mod.key;
    if (
      !canEdit ||
      saving ||
      mod.platformOnly ||
      platformSet.has(key)
    ) {
      return;
    }
    setNotice("");
    setError("");
    if (nextOn) {
      setRevokes((prev) => prev.filter((k) => k !== key));
      if (!baseSet.has(key)) {
        setGrants((prev) => (prev.includes(key) ? prev : [...prev, key]));
      } else {
        setGrants((prev) => prev.filter((k) => k !== key));
      }
    } else {
      setGrants((prev) => prev.filter((k) => k !== key));
      if (baseSet.has(key)) {
        setRevokes((prev) => (prev.includes(key) ? prev : [...prev, key]));
      } else {
        setRevokes((prev) => prev.filter((k) => k !== key));
      }
    }
    setDirty(true);
  };

  const resetModule = (mod) => {
    if (saving) return;
    setGrants((prev) => prev.filter((k) => k !== mod.key));
    setRevokes((prev) => prev.filter((k) => k !== mod.key));
    setNotice("");
    setError("");
    setDirty(true);
  };

  const save = async () => {
    if (!canEdit || saving || loading) return;
    const competitionScope = scope === "competition" && competitionId;
    if (scope === "competition" && !competitionId) {
      setError("No active competition selected for a competition-scoped assignment.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const res = await apiCall(API_ROUTES.ROLE_TEMPLATES.ASSIGNMENT(membershipId), {
        method: "PUT",
        body: JSON.stringify({
          competition_id: competitionScope ? competitionId : null,
          template_id: templateId || null,
          custom_grants: grants,
          custom_revokes: revokes,
        }),
      });
      setEffectiveFromServer(
        Array.isArray(res?.effectivePermissions) ? res.effectivePermissions : null
      );
      setHasAccess(true);
      setDirty(false);
      setNotice(
        competitionScope
          ? `Saved competition privileges for ${competition?.name || "this competition"}.`
          : "Saved organization-default privileges."
      );
      onSaved?.(res);
    } catch (err) {
      setError(err?.message || "Failed to save privileges");
    } finally {
      setSaving(false);
    }
  };

  const scopeLabel =
    scope === "competition" && competitionId
      ? `Competition — ${competition?.name || competitionId}`
      : "Organization default";
  const scopeDescription =
    scope === "competition" && competitionId
      ? `Applies only to ${competition?.name || "this competition"} and takes precedence over the organization default.`
      : "Applies to competitions without a competition-specific override.";

  const platformCount = catalog.filter(
    (m) => m.platformOnly || platformSet.has(m.key)
  ).length;
  const overrideCount = grants.length + revokes.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-accent-amber" />
            Custom Privileges — {targetName}
          </DialogTitle>
          <DialogDescription>
            {targetEmail ? `${targetEmail} · ` : ""}
            {ROLE_LABELS[targetRole] || targetRole || "Staff"}. Effective modules = base template + custom grants − custom revokes.
          </DialogDescription>
        </DialogHeader>

        {!customizable ? (
          <div className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Custom privileges apply to staff memberships only (organizer, event coordinator, judge).
              Super Admin privileges cannot be customized, and participant/captain access follows legacy identity rules.
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium">Scope</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!competitionId || saving}
                  onClick={() => changeScope("competition")}
                  className={cn(
                    "rounded-lg border p-3 text-left text-sm transition",
                    scope === "competition"
                      ? "border-primary bg-primary/10"
                      : "border-border hover:bg-muted/60",
                    (!competitionId || saving) && "cursor-not-allowed opacity-60"
                  )}
                >
                  <span className="block font-medium">Competition override</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {competitionId
                      ? `Only ${competition?.name || "the active competition"}. Takes precedence over organization defaults.`
                      : "No active competition selected."}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => changeScope("org")}
                  className={cn(
                    "rounded-lg border p-3 text-left text-sm transition",
                    scope === "org"
                      ? "border-primary bg-primary/10"
                      : "border-border hover:bg-muted/60",
                    saving && "cursor-not-allowed opacity-60"
                  )}
                >
                  <span className="block font-medium">Organization default</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Used by competitions without a competition-specific assignment.
                  </span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
                <span className="font-medium">Editing scope:</span>
                <Badge variant={scope === "competition" ? "default" : "secondary"}>
                  {scopeLabel}
                </Badge>
                <span className="text-xs text-muted-foreground">{scopeDescription}</span>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
              >
                {error}
              </div>
            )}
            {notice && (
              <div
                role="status"
                className="rounded-lg bg-accent-green/10 p-3 text-sm text-accent-green"
              >
                {notice}
              </div>
            )}

            {loading ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Loading privileges…
              </p>
            ) : catalog.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Module catalog unavailable.
              </p>
            ) : (
              <>
                {!hasAccess && (
                  <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                    {scope === "competition" && competitionId
                      ? "No competition-specific privileges are saved for this user yet. Effective access currently falls back to the organization default assignment; saving here creates a competition override."
                      : "No organization-default custom assignment is saved for this user yet. Role defaults apply."}
                  </p>
                )}

                <div className="space-y-2">
                  <p className="text-sm font-medium">Base template</p>
                  <Select
                    value={templateId || ROLE_DEFAULT_VALUE}
                    onValueChange={handleTemplateChange}
                    disabled={loading || saving}
                  >
                    <SelectTrigger
                      aria-label="Base role template"
                      className="w-full sm:max-w-md"
                    >
                      <SelectValue placeholder="Role default" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ROLE_DEFAULT_VALUE}>
                        Role default ({(roleDefaultTemplate?.name || ROLE_LABELS[targetRole] || targetRole)})
                      </SelectItem>
                      {scopeTemplates.map((t) => (
                        <SelectItem key={t._id} value={t._id}>
                          {t.name}
                          {t.is_system ? " (system)" : ""}
                          {t.competition_id ? " — this competition" : " — org default"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Base:{" "}
                    <span className="font-medium text-foreground">
                      {selectedBaseTemplate?.name || "Role default"}
                    </span>{" "}
                    ({baseSet.size} modules). Checkboxes show effective access; changes from the
                    base are marked Granted or Revoked and can be reset. Platform-only modules are
                    reserved for Super Admin memberships.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary">
                    {effectiveSet.size} effective modules
                  </Badge>
                  <Badge variant="outline">
                    {overrideCount} custom override{overrideCount === 1 ? "" : "s"}
                  </Badge>
                  <span>{platformCount} platform-only modules locked</span>
                </div>

                <div className="space-y-4">
                  {grouped.map(([category, mods]) => (
                    <div key={category}>
                      <h4 className="mb-2 text-sm font-semibold">
                        {CATEGORY_LABELS[category] || category}
                      </h4>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {mods.map((m) => {
                          const platform = m.platformOnly || platformSet.has(m.key);
                          const inBase = baseSet.has(m.key);
                          const granted = grants.includes(m.key);
                          const revoked = revokes.includes(m.key);
                          const effective = inBase ? !revoked : granted;
                          const disabled = saving || platform;
                          return (
                            <div
                              key={m.key}
                              className={cn(
                                "flex items-start gap-2 rounded-lg border border-border p-2.5",
                                platform && "bg-muted/30 opacity-60"
                              )}
                            >
                              <label
                                className={cn(
                                  "flex min-w-0 flex-1 items-start gap-2",
                                  disabled ? "cursor-not-allowed" : "cursor-pointer"
                                )}
                              >
                                <Checkbox
                                  checked={effective}
                                  disabled={disabled}
                                  onCheckedChange={(checked) =>
                                    setModuleEffective(m, checked === true)
                                  }
                                  aria-label={`${m.label} for ${targetName}`}
                                  className="mt-0.5"
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium leading-tight">
                                    {m.label}
                                    {platform && (
                                      <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                        platform
                                      </Badge>
                                    )}
                                    {granted && (
                                      <Badge variant="success" className="px-1.5 py-0 text-[10px]">
                                        granted
                                      </Badge>
                                    )}
                                    {revoked && (
                                      <Badge variant="error" className="px-1.5 py-0 text-[10px]">
                                        revoked
                                      </Badge>
                                    )}
                                  </span>
                                  <span className="mt-0.5 block text-xs text-muted-foreground">
                                    {m.description}
                                  </span>
                                </span>
                              </label>
                              {(granted || revoked) && !saving && (
                                <button
                                  type="button"
                                  onClick={() => resetModule(m)}
                                  title="Reset to template default"
                                  aria-label={`Reset ${m.label} to template default`}
                                  className="mt-0.5 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-border bg-muted/30 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">Effective modules preview</p>
                    <Badge variant="secondary">
                      {effectiveSet.size} of {customizableModules.length} customizable modules
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {catalog
                      .filter((m) => effectiveSet.has(m.key))
                      .map((m) => (
                        <Badge
                          key={m.key}
                          variant="outline"
                          className="px-2 py-0 text-[11px] font-normal"
                        >
                          {m.label}
                        </Badge>
                      ))}
                  </div>
                  {effectiveSet.size === 0 && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      No modules granted — this user will have no staff dashboard or API access at this scope.
                    </p>
                  )}
                  {effectiveFromServer && !dirty && (
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Saved effective modules from server: {effectiveFromServer.length}.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange?.(false)}
            disabled={saving}
          >
            {dirty ? "Cancel" : "Close"}
          </Button>
          {customizable && (
            <Button
              type="button"
              onClick={save}
              disabled={loading || saving || !canEdit || !dirty}
              className="min-w-[140px]"
            >
              <Save className="mr-1 h-4 w-4" />
              {saving ? "Saving…" : "Save privileges"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
