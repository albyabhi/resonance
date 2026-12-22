import {
  Users,
  Bell,
  ClipboardList,
  ClipboardCheck,
  CheckCircle,
  UserPlus,
  Calendar,
  Settings,
  FileDown,
  BarChart3,
  Shield,
  Image,
  MapPin,
  PenTool,
  Upload,
  Hash,
  Users as UsersIcon,
} from "lucide-react";

export const ACTION_CATEGORIES = {
  governance: {
    id: "governance",
    label: "Governance & Admin",
    description: "System permissions, competition setup, and audit logs",
    order: 1,
  },
  competitions: {
    id: "competitions",
    label: "Competitions & Venues",
    description: "Event scheduling, rules, and venue management",
    order: 2,
  },
  people: {
    id: "people",
    label: "Roster & Participants",
    description: "Houses, competitors, and chest number assignments",
    order: 3,
  },
  scoring: {
    id: "scoring",
    label: "Scoring & Results",
    description: "Score review, evaluations, and official result publishing",
    order: 4,
  },
  reports: {
    id: "reports",
    label: "Reports & Intelligence",
    description: "Comprehensive data exports, summaries, and analytics",
    order: 5,
  },
  personal: {
    id: "personal",
    label: "Personal Station",
    description: "My registrations, assigned events, and branding",
    order: 6,
  },
};

export const STAFF_ROLES = ["super_admin", "organizer", "event_coordinator", "judge"];

export function isStaffRole(roleKey) {
  return STAFF_ROLES.includes(roleKey);
}

/**
 * Filter actions for staff roles using effective module permissions.
 * Non-staff roles and sessions without loaded permissions keep the legacy
 * role-based action list (returns all actions).
 */
export function filterActionsByModules(actions, roleKey, permissions) {
  if (!isStaffRole(roleKey) || !Array.isArray(permissions)) return actions;
  return actions.filter((action) => {
    const mods = action.modules;
    return !mods?.length || mods.some((mod) => permissions.includes(mod));
  });
}

export const roleConfig = {
  super_admin: {
    title: "Super Admin",
    actions: [
      {
        label: "Manage Users",
        icon: Shield,
        category: "governance",
        description: "Administer staff roles and access credentials",
        modules: ["users.manage"],
      },
      {
        label: "Manage Competition",
        icon: Settings,
        category: "governance",
        description: "Configure competition parameters and rules",
        modules: ["competition.manage", "competition.setup"],
      },
      {
        label: "Activity Logs",
        icon: Bell,
        category: "governance",
        description: "Monitor real-time system changes and audit trail",
        modules: ["logs.view"],
      },
      {
        label: "Manage Events",
        icon: Calendar,
        category: "competitions",
        description: "Create, schedule, and edit competition events",
        modules: ["events.view"],
      },
      {
        label: "Manage Venues",
        icon: MapPin,
        category: "competitions",
        description: "Manage stages, halls, grounds, and locations",
        modules: ["venues.view"],
      },
      {
        label: "Manage Houses",
        icon: UsersIcon,
        category: "people",
        description: "Configure competing houses/groups and captains",
        modules: ["groups.manage"],
      },
      {
        label: "Manage Participants",
        icon: Users,
        category: "people",
        description: "Import and manage student participant records",
        modules: ["participants.view", "participants.manage"],
      },
      {
        label: "Result Submissions",
        icon: ClipboardCheck,
        category: "scoring",
        description: "Score review, judge aggregation, and result publishing",
        modules: ["results.view", "results.submit", "results.approve"],
      },
      {
        label: "Export Report",
        icon: FileDown,
        category: "reports",
        description: "Download CSV, JSON, and official printable results",
        modules: ["reports.export"],
      },
      {
        label: "Role Configuration",
        icon: Settings,
        category: "governance",
        description: "Configure role templates and per-user module privileges",
        modules: ["templates.manage"],
      },
    ],
    modules: { standings: true, events: true, stats: true },
  },

  organizer: {
    title: "Organizer",
    actions: [
      {
        label: "Manage Competition",
        icon: Settings,
        category: "governance",
        description: "Configure competition parameters and settings",
        modules: ["competition.manage", "competition.setup"],
      },
      {
        label: "Activity Logs",
        icon: Bell,
        category: "governance",
        description: "Monitor competition operational logs",
        modules: ["logs.view"],
      },
      {
        label: "Manage Events",
        icon: Calendar,
        category: "competitions",
        description: "Create, schedule, and configure events",
        modules: ["events.view"],
      },
      {
        label: "Manage Venues",
        icon: MapPin,
        category: "competitions",
        description: "Manage event locations and stages",
        modules: ["venues.view"],
      },
      {
        label: "Manage Houses",
        icon: UsersIcon,
        category: "people",
        description: "Configure competing houses and team groups",
        modules: ["groups.manage"],
      },
      {
        label: "Manage Participants",
        icon: Users,
        category: "people",
        description: "Manage registered participants and enrollments",
        modules: ["participants.view", "participants.manage"],
      },
      {
        label: "Result Submissions",
        icon: ClipboardCheck,
        category: "scoring",
        description: "Verify scores, approve outcomes, and publish results",
        modules: ["results.view", "results.submit", "results.approve"],
      },
      {
        label: "Export Report",
        icon: FileDown,
        category: "reports",
        description: "Export scoreboard data and placement sheets",
        modules: ["reports.export"],
      },
    ],
    modules: { standings: true, events: true, stats: true },
  },

  event_coordinator: {
    title: "Event Coordinator",
    actions: [
      {
        label: "Manage Events",
        icon: Calendar,
        category: "competitions",
        description: "View and coordinate assigned competition events",
        modules: ["events.view"],
      },
      {
        label: "Manage Venues",
        icon: MapPin,
        category: "competitions",
        description: "Check venue status and stage allocations",
        modules: ["venues.view"],
      },
      {
        label: "Event Participants",
        icon: Users,
        category: "people",
        description: "Track registered competitors across events",
        modules: ["participants.view"],
      },
      {
        label: "Assign Chest Numbers",
        icon: Hash,
        category: "people",
        description: "Generate and assign sequential chest numbers",
        modules: ["teams.chest"],
      },
      {
        label: "Result Submissions",
        icon: ClipboardCheck,
        category: "scoring",
        description: "Submit and review event scoring records",
        modules: ["results.view", "results.submit", "results.approve"],
      },
    ],
    modules: { standings: true, events: true, stats: true },
  },

  judge: {
    title: "Judge",
    actions: [
      {
        label: "Judge Dashboard",
        icon: ClipboardList,
        category: "scoring",
        description: "Active one-by-one scoring session for assigned events",
        modules: ["judge.scoring"],
      },
      {
        label: "My Scores",
        icon: CheckCircle,
        category: "scoring",
        description: "View history of submitted judge evaluation sheets",
        modules: ["judge.scoring"],
      },
    ],
    modules: { standings: false, events: false, stats: false },
  },

  house_captain: {
    title: "House Captain",
    actions: [
      {
        label: "My House",
        icon: UsersIcon,
        category: "people",
        description: "Manage your house participants and team roster",
      },
      {
        label: "Event Registration",
        icon: Calendar,
        category: "competitions",
        description: "Register house members into eligible events",
      },
      {
        label: "Manage House Logo",
        icon: Image,
        category: "personal",
        description: "Update house emblem, insignia, and brand logo",
      },
    ],
    modules: { standings: true, events: true, stats: true },
  },

  participant: {
    title: "Participant",
    actions: [
      {
        label: "Event Registration",
        icon: UserPlus,
        category: "competitions",
        description: "Register yourself into open competition events",
      },
      {
        label: "My Events",
        icon: Calendar,
        category: "personal",
        description: "Check registered event schedules and placements",
      },
    ],
    modules: { standings: true, events: true, stats: true },
  },

  viewer: {
    title: "Viewer",
    actions: [],
    modules: { standings: true, events: true, stats: true },
  },
};

export function normalizeRole(role, isCaptain = false) {
  const key = String(role || "").toLowerCase().trim();

  if (["super_admin", "admin", "administrator"].includes(key)) return "super_admin";
  if (["organizer"].includes(key)) return "organizer";
  if (["event_coordinator", "coordinator", "student coordinator", "student_coordinator"].includes(key)) return "event_coordinator";
  if (["judge", "faculty", "faculty coordinator", "faculty_coordinator"].includes(key)) return "judge";
  if (["participant", "student"].includes(key)) {
    if (isCaptain) return "house_captain";
    return "participant";
  }
  if (["captain", "house_captain", "house", "house captain", "house_captain", "house coordinator", "house_coordinator"].includes(key)) return "house_captain";
  return "viewer";
}

export function getUserActions(roleKey, permissions) {
  const cfg = roleConfig[roleKey] ?? roleConfig.viewer;
  return filterActionsByModules([...(cfg.actions ?? [])], roleKey, permissions);
}

export function formatActionLabel(label, groupLabel = "House", groupLabelPlural = "Houses") {
  return String(label || "")
    .replace(/Houses/g, groupLabelPlural || "Houses")
    .replace(/Groups/g, groupLabelPlural || "Groups")
    .replace(/House/g, groupLabel || "House")
    .replace(/Group/g, groupLabel || "Group");
}

export function getActionSlug(label, groupLabel = "House", groupLabelPlural = "Houses") {
  const dynamic = formatActionLabel(label, groupLabel, groupLabelPlural);
  return dynamic.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export function getCategorizedActions(roleKey, groupLabel = "House", groupLabelPlural = "Houses", permissions) {
  const actions = getUserActions(roleKey, permissions);
  const categoriesMap = {};

  for (const action of actions) {
    const catKey = action.category || "personal";
    if (!categoriesMap[catKey]) {
      const baseCat = ACTION_CATEGORIES[catKey] || {
        id: catKey,
        label: catKey.charAt(0).toUpperCase() + catKey.slice(1),
        description: "",
        order: 99,
      };
      categoriesMap[catKey] = {
        ...baseCat,
        actions: [],
      };
    }
    const dynamicLabel = formatActionLabel(action.label, groupLabel, groupLabelPlural);
    const slug = getActionSlug(action.label, groupLabel, groupLabelPlural);

    categoriesMap[catKey].actions.push({
      ...action,
      dynamicLabel,
      slug,
      path: `/dashboard/${slug}`,
    });
  }

  return Object.values(categoriesMap).sort((a, b) => (a.order || 99) - (b.order || 99));
}
