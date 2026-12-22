import { useMemo } from "react";
import { useAuth } from "../components/AuthContext";
import { roleConfig } from "../components/dashboard/roleConfig";

export default function usePermission() {
  const { user, role: contextRole, permissions } = useAuth();

  const resolvedRole = useMemo(() => {
    const raw = contextRole || user?.role || "viewer";
    return String(raw).toLowerCase().trim();
  }, [contextRole, user?.role]);

  const hasRole = useMemo(() => {
    return (role) => {
      if (!role) return true;
      return resolvedRole === role;
    };
  }, [resolvedRole]);

  const hasAnyRole = useMemo(() => {
    return (...roles) => {
      return roles.some((r) => resolvedRole === r);
    };
  }, [resolvedRole]);

  const isStaff = useMemo(() => {
    return ["super_admin", "organizer", "event_coordinator", "judge"].includes(resolvedRole);
  }, [resolvedRole]);

  const canManage = useMemo(() => {
    return ["super_admin", "organizer"].includes(resolvedRole);
  }, [resolvedRole]);

  const displayRole = useMemo(() => {
    const cfg = roleConfig[resolvedRole];
    return cfg?.title || resolvedRole;
  }, [resolvedRole]);

  // Template modules returned by the backend. Null means "not applicable /
  // not loaded": non-staff identity roles keep their legacy rules, and staff
  // sessions without a loaded payload fall back to role checks.
  const hasModule = useMemo(() => {
    return (mod) => {
      if (!mod) return true;
      if (!isStaff || !permissions) return null;
      return permissions.includes(mod);
    };
  }, [isStaff, permissions]);

  const hasAnyModule = useMemo(() => {
    return (...mods) => {
      if (!mods.length) return true;
      if (!isStaff || !permissions) return null;
      return mods.some((m) => permissions.includes(m));
    };
  }, [isStaff, permissions]);

  return {
    hasRole,
    hasAnyRole,
    isStaff,
    canManage,
    role: resolvedRole,
    displayRole,
    permissions,
    hasModule,
    hasAnyModule,
  };
}
