import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../AuthContext";
import { apiJson, API_ROUTES } from "../../utils/apiClient";
import usePermission from "../../hooks/usePermission";
import UserPrivilegesDialog from "./privileges/UserPrivilegesDialog";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import { Checkbox } from "../ui/checkbox";
import { Trash2, Plus, Save, ShieldAlert } from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL;
const CUSTOMIZABLE_ROLES = ["organizer", "event_coordinator", "judge"];
const ROLE_LABELS = {
  organizer: "Organizer",
  event_coordinator: "Event Coordinator",
  judge: "Judge",
};

export default function ManageRoleTemplates() {
  const { token, competition } = useAuth();
  const { hasRole, hasModule } = usePermission();
  const competitionId = competition?._id || competition?.id || competition?.competition_id;
  // Template + assignment administration is gated by the platform-only
  // `templates.manage` module (legacy super_admin fallback while unknown).
  const canManageTemplates =
    hasModule("templates.manage") ?? hasRole("super_admin");

  const [catalog, setCatalog] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Template editor state
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("");
  const [perms, setPerms] = useState([]);
  const [isNew, setIsNew] = useState(false);

  // Per-user custom privileges dialog target
  const [selectedUserId, setSelectedUserId] = useState("");
  const [privilegesTarget, setPrivilegesTarget] = useState(null);

  const apiCall = useCallback(async (endpoint, options = {}) => {
    if (!token) throw new Error("No auth token available");
    return apiJson(`${API_BASE_URL}${endpoint}`, {
      method: options.method || "GET",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      body: options.body,
    });
  }, [token]);

  const load = useCallback(async () => {
    try {
      setLoading(true); setError("");
      const [catRes, tplRes, usersRes] = await Promise.all([
        apiCall(API_ROUTES.ROLE_TEMPLATES.CATALOG),
        apiCall(API_ROUTES.ROLE_TEMPLATES.LIST(competitionId ? { competition_id: competitionId } : {})),
        apiCall("/api/users?status=active"),
      ]);
      setCatalog(catRes.modules || catRes.data?.modules || []);
      const tpls = tplRes.templates || tplRes.data?.templates || [];
      setTemplates(tpls);
      setUsers(usersRes.users || usersRes.data?.users || usersRes.data || []);
      if (tpls.length && !selectedId) {
        const first = tpls.find((t) => t.key === "organizer") || tpls[0];
        setSelectedId(first._id); setName(first.name); setPerms(first.permissions || []); setIsNew(false);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitionId, apiCall]);

  useEffect(() => { if (token && canManageTemplates) load(); }, [token, canManageTemplates, load]);

  const grouped = useMemo(() => {
    const g = {};
    for (const m of catalog) (g[m.category] ||= []).push(m);
    return g;
  }, [catalog]);

  const platformKeys = useMemo(
    () => new Set(catalog.filter((m) => m.platformOnly).map((m) => m.key)),
    [catalog]
  );

  const eligibleUsers = useMemo(
    () =>
      users.filter((u) =>
        CUSTOMIZABLE_ROLES.includes(
          String(u.membership_role || u.role || "").toLowerCase()
        )
      ),
    [users]
  );

  const selectedUser =
    eligibleUsers.find((u) => u._id === selectedUserId) || null;

  const selected = templates.find((t) => t._id === selectedId);
  const locked = selected?.key === "super_admin" && !isNew;

  const toggle = (set, list, key) => set(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  const pickTemplate = (id) => {
    setSelectedId(id); setIsNew(false); setNotice("");
    const t = templates.find((x) => x._id === id);
    if (t) {
      setName(t.name);
      setPerms((t.permissions || []).filter((k) => !platformKeys.has(k)));
    }
  };

  const startNew = () => {
    setIsNew(true); setSelectedId(""); setName(""); setPerms([]); setNotice("");
  };

  const saveTemplate = async () => {
    try {
      setError(""); setNotice("");
      const editablePerms = perms.filter((k) => !platformKeys.has(k));
      if (isNew) {
        await apiCall(API_ROUTES.ROLE_TEMPLATES.CREATE, {
          method: "POST",
          body: JSON.stringify({ name, permissions: editablePerms, competition_id: competitionId || null }),
        });
        setNotice("Template created.");
      } else {
        await apiCall(API_ROUTES.ROLE_TEMPLATES.UPDATE(selectedId), {
          method: "PUT",
          body: JSON.stringify({ name, permissions: editablePerms }),
        });
        setNotice("Template saved. Assignments using it update immediately.");
      }
      await load();
    } catch (err) { setError(err.message); }
  };

  const deleteTemplate = async () => {
    if (!selected || selected.is_system) return;
    if (!window.confirm(`Delete template "${selected.name}"?`)) return;
    try {
      await apiCall(API_ROUTES.ROLE_TEMPLATES.DELETE(selected._id), { method: "DELETE" });
      setNotice("Template deleted.");
      setSelectedId(""); setIsNew(false);
      await load();
    } catch (err) { setError(err.message); }
  };

  const openPrivilegesForSelected = () => {
    if (!selectedUser) return;
    setPrivilegesTarget({
      membershipId: selectedUser._id,
      name: selectedUser.name || selectedUser.username || "Staff member",
      email: selectedUser.email || selectedUser.username || "",
      role: String(
        selectedUser.membership_role || selectedUser.role || ""
      ).toLowerCase(),
    });
  };

  if (!canManageTemplates) {
    return (
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldAlert size={18} /> Role Configuration</CardTitle></CardHeader>
        <CardContent>Role Configuration requires the Role Templates (templates.manage) permission, held by Super Admin memberships only.</CardContent></Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Role Configuration</h2>
        <p className="text-sm text-muted-foreground">
          Templates are scoped to the active competition ({competition?.name || "organization default"}). Users get template modules plus their custom grants, minus revokes. Platform-only modules are reserved for Super Admin memberships.
        </p>
      </div>
      {error && <div className="text-sm text-red-600">{error}</div>}
      {notice && <div className="text-sm text-green-600">{notice}</div>}
      {loading && <div className="text-sm text-muted-foreground">Loading…</div>}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Templates</CardTitle>
          <Button size="sm" variant="outline" onClick={startNew}><Plus size={14} className="mr-1" /> New template</Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {templates.map((t) => (
              <button key={t._id} onClick={() => pickTemplate(t._id)}
                className={`px-3 py-1.5 rounded-md border text-sm ${selectedId === t._id && !isNew ? "bg-primary text-primary-foreground" : ""}`}>
                {t.name} {t.is_system && <Badge variant="secondary" className="ml-1">system</Badge>}
                {!t.competition_id && <Badge variant="outline" className="ml-1">org default</Badge>}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Input value={name} disabled={locked} onChange={(e) => setName(e.target.value)} placeholder="Template name" className="max-w-xs" />
            {selected && !selected.is_system && !isNew && (
              <Button size="sm" variant="outline" onClick={deleteTemplate}><Trash2 size={14} className="mr-1" /> Delete</Button>
            )}
          </div>
          {locked && <p className="text-xs text-muted-foreground">The Super Admin template always grants every module and cannot be edited.</p>}
          {Object.entries(grouped).map(([cat, mods]) => (
            <div key={cat}>
              <h4 className="text-sm font-medium capitalize mb-2">{cat}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {mods.map((m) => (
                  <label key={m.key} className={`flex items-start gap-2 text-sm ${m.platformOnly ? "opacity-60" : ""}`}>
                    <Checkbox checked={perms.includes(m.key)} disabled={locked || m.platformOnly}
                      onCheckedChange={() => { if (!m.platformOnly) toggle(setPerms, perms, m.key); }} />
                    <span>{m.label} {m.platformOnly && <Badge variant="outline">platform</Badge>}
                      <span className="block text-xs text-muted-foreground">{m.description}</span></span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          <Button onClick={saveTemplate} disabled={locked || !name.trim()}><Save size={14} className="mr-1" /> {isNew ? "Create template" : "Save template"}</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Per-user custom privileges</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Customize modules for an organizer, event coordinator, or judge. Choose the competition override or organization default inside the dialog.
          </p>
          {eligibleUsers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No customizable staff members found. Organizer, Event Coordinator, and Judge memberships appear here.
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="border rounded-md px-2 py-1.5 text-sm bg-background"
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                aria-label="Staff member"
              >
                <option value="">Select staff member…</option>
                {eligibleUsers.map((u) => {
                  const roleKey = String(u.membership_role || u.role || "").toLowerCase();
                  return (
                    <option key={u._id} value={u._id}>
                      {u.name || u.username || "Unnamed"} ({ROLE_LABELS[roleKey] || roleKey})
                    </option>
                  );
                })}
              </select>
              <Button
                size="sm"
                onClick={openPrivilegesForSelected}
                disabled={!selectedUser}
              >
                Custom privileges…
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {privilegesTarget && (
        <UserPrivilegesDialog
          key={privilegesTarget.membershipId}
          open
          onOpenChange={(open) => {
            if (!open) setPrivilegesTarget(null);
          }}
          target={privilegesTarget}
        />
      )}
    </div>
  );
}
