import { Button } from "../../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../ui/dropdown-menu";
import { MoreHorizontal, Pencil, Power, UserCheck, Share2, Eye } from "lucide-react";
import {
  canDeactivateEvent,
  getDeactivationBlockedReason,
  getEventId,
  isEventActive,
} from "./eventConstants";

/**
 * Single shared row-action control for desktop + mobile.
 * Primary Edit stays visible; everything else lives in an overflow menu
 * so mobile cards stay light (44px targets) with zero logic duplication.
 */
export default function EventRowActions({
  event,
  onEdit,
  onManageJudges,
  onShare,
  onViewRegistrations,
  onStatusChange,
  onDelay,
  onResume,
  onToggleAvailability,
  align = "end",
  canEdit = true,
  canManageJudges = true,
  canChangeAvailability = true,
  canDelayResume = true,
}) {
  const id = getEventId(event);
  const s = event?.status || "draft";
  const active = isEventActive(event);
  const showEdit = canEdit && onEdit;

  const deactivationReason = !canChangeAvailability
    ? "Only organizers can change event availability"
    : getDeactivationBlockedReason(event?.status);
  const canToggle = canChangeAvailability && (active ? canDeactivateEvent(event) : true);
  const availabilityLabel = active ? "Deactivate event" : "Activate event";

  // Status changes require events.edit; delay/resume require events.manage.
  // Workflow changes are blocked while an event is inactive.
  const statusLabel = !active
    ? null
    : s === "draft"
      ? (canEdit && onStatusChange ? "Open registration" : null)
      : s === "registration_open"
        ? (canEdit && onStatusChange ? "Close registration" : null)
        : s === "delayed"
          ? (canDelayResume && onResume ? "Resume event" : null)
          : s !== "cancelled"
            ? (canDelayResume && onDelay ? "Delay event" : null)
            : null;

  const handleStatusAction = () => {
    if (s === "draft" || s === "registration_open") {
      if (!canEdit) return;
      onStatusChange?.(id, s === "draft" ? "registration_open" : "registration_closed");
    } else if (s === "delayed") {
      if (!canDelayResume) return;
      onResume?.(id);
    } else if (s !== "cancelled") {
      if (!canDelayResume) return;
      onDelay?.(id);
    }
  };

  const showOverflow =
    (canManageJudges && onManageJudges) ||
    onShare ||
    onViewRegistrations ||
    statusLabel ||
    (canChangeAvailability && onToggleAvailability);

  if (!showEdit && !showOverflow) return null;

  if (!showOverflow) {
    return (
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onEdit?.(event)}
          className="min-h-[36px]"
        >
          <Pencil className="h-3.5 w-3.5 md:mr-1" />
          <span className="hidden sm:inline">Edit</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {showEdit && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onEdit?.(event)}
          className="min-h-[36px]"
        >
          <Pencil className="h-3.5 w-3.5 md:mr-1" />
          <span className="hidden sm:inline">Edit</span>
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            aria-label={`More actions for ${event?.title || event?.name || "event"}`}
            className="min-h-[36px] min-w-[36px] px-2"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align={align} className="w-56">
          <DropdownMenuLabel>Event actions</DropdownMenuLabel>
          {canManageJudges && (
            <DropdownMenuItem
              onSelect={() => onManageJudges?.(event)}
              className="min-h-[44px] cursor-pointer"
            >
              <UserCheck className="mr-2 h-4 w-4 text-accent-amber" />
              Manage judges
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={() => onShare?.(event)}
            className="min-h-[44px] cursor-pointer"
          >
            <Share2 className="mr-2 h-4 w-4 text-accent-amber" />
            Share invite
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => onViewRegistrations?.(event)}
            className="min-h-[44px] cursor-pointer"
          >
            <Eye className="mr-2 h-4 w-4 text-accent-amber" />
            View registrations
          </DropdownMenuItem>
          {statusLabel && (
            <DropdownMenuItem
              onSelect={handleStatusAction}
              className="min-h-[44px] cursor-pointer"
            >
              {statusLabel}
            </DropdownMenuItem>
          )}
          {!active && (
            <DropdownMenuItem
              disabled
              className="min-h-[44px] text-muted-foreground"
            >
              Reactivate to change workflow status
            </DropdownMenuItem>
          )}
          {canChangeAvailability && onToggleAvailability && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={!canToggle}
                title={active && !canToggle ? deactivationReason || undefined : undefined}
                onSelect={() => canToggle && onToggleAvailability?.(event)}
                className="min-h-[44px] cursor-pointer"
              >
                <Power className="mr-2 h-4 w-4" />
                {availabilityLabel}
                {active && !canToggle ? " (blocked)" : ""}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
