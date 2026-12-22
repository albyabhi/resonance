import React, { useState } from "react";
import { Plus } from "lucide-react";
import { useAuth } from "../AuthContext";
import { useCompetition } from "../../context/CompetitionContext";
import { useRealtime } from "../../context/RealtimeContext";
import usePermission from "../../hooks/usePermission";
import ManageJudges from "./ManageJudges";
import { Button } from "../ui/button";
import { useEvents } from "./events/useEvents";
import { useEventForm } from "./events/useEventForm";
import EventFilters from "./events/EventFilters";
import EventList from "./events/EventList";
import EventFormWizard from "./events/EventFormWizard";
import {
  ShareEventDialog,
  EventAvailabilityDialog,
  VenueDialog,
  DelayResumeDialog,
} from "./events/EventDialogs";
import EventRegistrationsDialog from "./events/EventRegistrationsDialog";

const ManageEvents = () => {
  const { token, competition, role } = useAuth();
  const { groupLabel } = useCompetition();
  const { lastUpdate } = useRealtime() || {};
  const [activeTab, setActiveTab] = useState("manage");
  const [sharingEvent, setSharingEvent] = useState(null);
  const [viewingRegistrations, setViewingRegistrations] = useState(null);
  const [managingJudges, setManagingJudges] = useState(null);
  const [availabilityEvent, setAvailabilityEvent] = useState(null);
  const [delayResume, setDelayResume] = useState(null);
  const [showCreateVenue, setShowCreateVenue] = useState(false);
  const [createVenueContext, setCreateVenueContext] = useState(null);

  const eventsApi = useEvents({ token, competition, lastUpdate });
  const {
    filteredEvents,
    events,
    usageByEventId,
    coordinators,
    venues,
    loading,
    error,
    setError,
    filter,
    setFilter,
    activeFilterCount,
    apiCall,
    changeStatus,
    delayEvent,
    resumeEvent,
    upsertEventInList,
    createVenue,
    changeAvailability,
  } = eventsApi;

  const form = useEventForm({
    apiCall,
    competition,
    groupLabel,
    onSaved: (savedEvent, editingId) => {
      upsertEventInList(savedEvent, editingId);
      setActiveTab("manage");
    },
  });

  const isCoordinator = role === "event_coordinator";
  const { hasModule } = usePermission();
  // Staff capabilities follow the module catalog (legacy role fallback while
  // permissions are unknown). Coordinators keep custom-privilege overrides.
  const canAdd = hasModule("events.create") ?? !isCoordinator;
  const canEdit = hasModule("events.edit") ?? true;
  const canChangeAvailability = hasModule("events.manage") ?? !isCoordinator;
  const canDelayResume = hasModule("events.manage") ?? !isCoordinator;
  const canManageJudges = hasModule("judges.assign") ?? !isCoordinator;
  const showFormTab = canEdit || canAdd;

  const startAdd = () => {
    if (!canAdd) return;
    form.startAdd();
    setActiveTab("form");
  };

  const startEdit = async (evt) => {
    if (!canEdit) return;
    try {
      await form.startEdit(evt);
      setActiveTab("form");
    } catch {
      /* error surfaced in form */
      setActiveTab("form");
    }
  };

  const cancelForm = () => {
    form.resetForms();
    setActiveTab("manage");
  };

  const refreshEditedStatus = async () => {
    if (!form.editingEventId) return;
    try {
      const { data: evt } = await apiCall(`/api/event/${form.editingEventId}`);
      form.setEventForm((prev) => ({ ...prev, status: evt.status }));
    } catch (e) {
      console.error("Failed to refresh event status", e);
    }
  };

  const handleVenueCreate = async (venueForm) => {
    const newVenue = await createVenue(venueForm);
    form.applyVenueSelection(newVenue, createVenueContext);
    setShowCreateVenue(false);
    setCreateVenueContext(null);
    return newVenue;
  };

  return (
    <div className="min-h-dvh bg-background p-3 sm:p-4">
      <div className="mx-auto max-w-7xl">
        <div className="mb-4">
          <h1 className="mb-1 text-xl font-bold text-card-foreground md:text-2xl">
            Events Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Create and schedule events, define rules, and configure scoring
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-center rounded-lg border border-destructive bg-destructive/10 px-4 py-3 text-destructive-foreground">
            <span className="flex-1 text-sm">{error}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setError("")}
              className="ml-2 h-auto p-1 text-destructive-foreground hover:text-destructive"
              aria-label="Dismiss error"
            >
              ×
            </Button>
          </div>
        )}

        <div className="mb-4 space-y-4">
          {activeTab === "manage" ? (
            <>
              <EventFilters
                filter={filter}
                onChange={setFilter}
                onAdd={startAdd}
                canAdd={canAdd}
                resultCount={filteredEvents.length}
                totalCount={events.length}
                activeFilterCount={activeFilterCount}
              />
              <EventList
                events={filteredEvents}
                usageByEventId={usageByEventId}
                loading={loading}
                groupLabel={groupLabel}
                onEdit={canEdit ? startEdit : undefined}
                onShare={setSharingEvent}
                onViewRegistrations={setViewingRegistrations}
                onManageJudges={canManageJudges ? setManagingJudges : undefined}
                onStatusChange={canEdit ? changeStatus : undefined}
                onDelay={canDelayResume ? (id) => setDelayResume({ action: "delay", eventId: id }) : undefined}
                onResume={canDelayResume ? (id) => setDelayResume({ action: "resume", eventId: id }) : undefined}
                onToggleAvailability={
                  canChangeAvailability ? setAvailabilityEvent : undefined
                }
                onAdd={startAdd}
                canAdd={canAdd}
                canEdit={canEdit}
                canManageJudges={canManageJudges}
                canChangeAvailability={canChangeAvailability}
                canDelayResume={canDelayResume}
              />
            </>
          ) : showFormTab ? (
            <EventFormWizard
              form={form}
              coordinators={coordinators}
              venues={venues}
              groupLabel={groupLabel}
              onCancel={cancelForm}
              onStatusChanged={refreshEditedStatus}
              canChangeAvailability={canChangeAvailability}
              onRequestVenue={(ctx) => {
                setCreateVenueContext(ctx);
                setShowCreateVenue(true);
              }}
            />
          ) : null}
        </div>

        {/* Mobile FAB for quick create */}
        {canAdd && activeTab === "manage" && (
          <Button
            onClick={startAdd}
            aria-label="Create new event"
            className="fixed bottom-20 right-4 z-30 h-14 w-14 rounded-full bg-accent-amber p-0 text-white shadow-lg hover:bg-accent-amber/90 md:hidden"
          >
            <Plus className="h-6 w-6" />
          </Button>
        )}

        <ShareEventDialog
          event={sharingEvent}
          onClose={() => setSharingEvent(null)}
        />

        <EventRegistrationsDialog
          event={viewingRegistrations}
          open={!!viewingRegistrations}
          onClose={() => setViewingRegistrations(null)}
          apiCall={apiCall}
          competitionId={
            competition?._id || competition?.id || competition?.competition_id
          }
        />

        {canChangeAvailability && (
          <EventAvailabilityDialog
            event={availabilityEvent}
            onClose={() => setAvailabilityEvent(null)}
            onConfirm={(isActive, includeInResults) => {
              if (!availabilityEvent) return;
              const id =
                availabilityEvent._id ||
                availabilityEvent.event_id ||
                availabilityEvent.id;
              return changeAvailability(id, isActive, includeInResults);
            }}
          />
        )}

        <VenueDialog
          open={showCreateVenue}
          onClose={() => {
            setShowCreateVenue(false);
            setCreateVenueContext(null);
          }}
          onCreate={handleVenueCreate}
        />

        {canDelayResume && (
          <DelayResumeDialog
            mode={delayResume}
            onClose={() => setDelayResume(null)}
            onConfirm={(remarks) =>
              delayResume?.action === "delay"
                ? delayEvent(delayResume.eventId, remarks)
                : resumeEvent(delayResume.eventId, remarks)
            }
          />
        )}

        {canManageJudges && managingJudges && (
          <ManageJudges
            event={managingJudges}
            onClose={() => setManagingJudges(null)}
            onUpdated={() => eventsApi.fetchAll()}
          />
        )}
      </div>
    </div>
  );
};

export default ManageEvents;
