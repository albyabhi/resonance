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

  // Template modules returned by the backend (null = not loaded yet -> legacy role rules).
  const hasModule = useMemo(() => {
    return (mod) => {
      if (!mod) return true;
      if (!permissions) return null; // unknown: caller should fall back to role checks
      return permissions.includes(mod);
    };
  }, [permissions]);

  const hasAnyModule = useMemo(() => {
    return (...mods) => {
      if (!permissions) return null;
      return mods.some((m) => permissions.includes(m));
    };
  }, [permissions]);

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
