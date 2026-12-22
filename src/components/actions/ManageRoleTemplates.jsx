import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../AuthContext";
import { apiJson, API_ROUTES } from "../../utils/apiClient";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import { Checkbox } from "../ui/checkbox";
import { Trash2, Plus, Save, ShieldAlert } from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_BACKEND_URL;

export default function ManageRoleTemplates() {
  const { token, competition, role } = useAuth();
  const competitionId = competition?._id || competition?.id || competition?.competition_id;
  const isSuperAdmin = String(role || "").toLowerCase() === "super_admin";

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

  // Per-user assignment state
  const [assignUserId, setAssignUserId] = useState("");
  const [assignTemplateId, setAssignTemplateId] = useState("");
  const [grants, setGrants] = useState([]);
  const [revokes, setRevokes] = useState([]);
  const [effective, setEffective] = useState(null);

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
      setCatalog(catRes.data?.modules || catRes.modules || []);
      const tpls = tplRes.data?.templates || tplRes.templates || [];
      setTemplates(tpls);
      setUsers(usersRes.data?.users || usersRes.data || []);
      if (tpls.length && !selectedId) {
        const first = tpls.find((t) => t.key === "organizer") || tpls[0];
        setSelectedId(first._id); setName(first.name); setPerms(first.permissions || []); setIsNew(false);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitionId, apiCall]);

  useEffect(() => { if (token && isSuperAdmin) load(); }, [token, isSuperAdmin, load]);

  const grouped = useMemo(() => {
    const g = {};
    for (const m of catalog) (g[m.category] ||= []).push(m);
    return g;
  }, [catalog]);

  const selected = templates.find((t) => t._id === selectedId);
  const locked = selected?.key === "super_admin" && !isNew;

  const toggle = (set, list, key) => set(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);

  const pickTemplate = (id) => {
    setSelectedId(id); setIsNew(false); setNotice("");
    const t = templates.find((x) => x._id === id);
    if (t) { setName(t.name); setPerms(t.permissions || []); }
  };

  const startNew = () => {
    setIsNew(true); setSelectedId(""); setName(""); setPerms([]); setNotice("");
  };

  const saveTemplate = async () => {
    try {
      setError(""); setNotice("");
      if (isNew) {
        await apiCall(API_ROUTES.ROLE_TEMPLATES.CREATE, {
          method: "POST",
          body: JSON.stringify({ name, permissions: perms, competition_id: competitionId || null }),
        });
        setNotice("Template created.");
      } else {
        await apiCall(API_ROUTES.ROLE_TEMPLATES.UPDATE(selectedId), {
          method: "PUT",
          body: JSON.stringify({ name, permissions: perms }),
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

  const loadAssignment = async (membershipId) => {
    setAssignUserId(membershipId); setGrants([]); setRevokes([]); setEffective(null);
    if (!membershipId) return;
    try {
      const res = await apiCall(`${API_ROUTES.ROLE_TEMPLATES.ASSIGNMENT(membershipId)}${competitionId ? `?competition_id=${competitionId}` : ""}`);
      const data = res.data || res;
      if (data.access) {
        setAssignTemplateId(data.access.template_id || "");
        setGrants(data.access.custom_grants || []);
        setRevokes(data.access.custom_revokes || []);
      }
      setEffective(data.effectivePermissions || null);
    } catch (err) { setError(err.message); }
  };

  const saveAssignment = async () => {
    try {
      setError(""); setNotice("");
      const res = await apiCall(API_ROUTES.ROLE_TEMPLATES.ASSIGNMENT(assignUserId), {
        method: "PUT",
        body: JSON.stringify({
          competition_id: competitionId || null,
          template_id: assignTemplateId || null,
          custom_grants: grants,
          custom_revokes: revokes,
        }),
      });
      const data = res.data || res;
      setEffective(data.effectivePermissions || null);
      setNotice("User privileges saved.");
    } catch (err) { setError(err.message); }
  };

  if (!isSuperAdmin) {
    return (
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldAlert size={18} /> Role Configuration</CardTitle></CardHeader>
        <CardContent>Role templates are managed by Super Admins only.</CardContent></Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Role Configuration</h2>
        <p className="text-sm text-muted-foreground">
          Templates are scoped to the active competition ({competition?.name || "organization default"}). Users get template modules plus their custom grants, minus revokes.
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
              <Button size="sm" variant="destructive" onClick={deleteTemplate}><Trash2 size={14} className="mr-1" /> Delete</Button>
            )}
          </div>
          {locked && <p className="text-xs text-muted-foreground">The Super Admin template always grants every module and cannot be edited.</p>}
          {Object.entries(grouped).map(([cat, mods]) => (
            <div key={cat}>
              <h4 className="text-sm font-medium capitalize mb-2">{cat}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {mods.map((m) => (
                  <label key={m.key} className="flex items-start gap-2 text-sm">
                    <Checkbox checked={perms.includes(m.key)} disabled={locked}
                      onCheckedChange={() => toggle(setPerms, perms, m.key)} />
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
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center">
            <select className="border rounded-md px-2 py-1.5 text-sm bg-background" value={assignUserId}
              onChange={(e) => loadAssignment(e.target.value)}>
              <option value="">Select user…</option>
              {users.map((u) => <option key={u._id} value={u._id}>{u.name || u.user_id} ({u.role || u.membership_role || ""})</option>)}
            </select>
            <select className="border rounded-md px-2 py-1.5 text-sm bg-background" value={assignTemplateId}
              onChange={(e) => setAssignTemplateId(e.target.value)}>
              <option value="">(role default)</option>
              {templates.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
            </select>
          </div>
          {assignUserId && (
            <>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-sm font-medium mb-2">Extra grants (added to template)</h4>
                  <div className="space-y-1.5 max-h-56 overflow-auto">
                    {catalog.map((m) => (
                      <label key={m.key} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={grants.includes(m.key)} onCheckedChange={() => toggle(setGrants, grants, m.key)} />
                        {m.label} {m.platformOnly && <Badge variant="outline">platform</Badge>}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-medium mb-2">Revokes (removed from template)</h4>
                  <div className="space-y-1.5 max-h-56 overflow-auto">
                    {catalog.map((m) => (
                      <label key={m.key} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={revokes.includes(m.key)} onCheckedChange={() => toggle(setRevokes, revokes, m.key)} />
                        {m.label} {m.platformOnly && <Badge variant="outline">platform</Badge>}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <Button onClick={saveAssignment}><Save size={14} className="mr-1" /> Save user privileges</Button>
              {effective && <p className="text-xs text-muted-foreground">Effective modules ({effective.length}): {effective.join(", ")}</p>}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
