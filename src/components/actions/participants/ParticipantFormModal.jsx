import { useEffect, useState } from "react";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../ui/dialog";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../../ui/select";
import { Loader2 } from "lucide-react";
import { getParticipantStatusMeta } from "./participantUi";

const EMPTY_FORM = { name: "", class: "", group_id: "", admission_no: "", phone: "", email: "", gender: "" };
const LIFECYCLE_STATUSES = ["withdrawn", "disqualified"];

export default function ParticipantFormModal({ open, initial, groups, groupLabel, saving, onSave, onClose }) {
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      const lifecycleLocked = LIFECYCLE_STATUSES.includes(initial.status);
      setForm({
        name: initial.name || "",
        class: initial.class || "",
        group_id: initial.group_id?._id || initial.group_id || "",
        admission_no: initial.admission_no || "",
        phone: initial.phone || "",
        email: initial.email || "",
        gender: initial.gender || "",
        // Withdrawn/disqualified participants keep their lifecycle status and
        // must be changed through the Change status dialog instead.
        ...(lifecycleLocked ? {} : { status: initial.status === "inactive" ? "inactive" : "active" }),
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [open, initial]);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const lifecycleLocked = Boolean(initial && LIFECYCLE_STATUSES.includes(initial.status));

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto w-[calc(100%-2rem)] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit participant" : "Add participant"}</DialogTitle>
          <DialogDescription>
            {initial ? "Update details. Group changes also update the competition enrollment." : "Creates the participant and mints a one-time setup link to share."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => { e.preventDefault(); onSave(form); }}
        >
          <div>
            <Label htmlFor="pf-group" className="sr-only">{groupLabel}</Label>
            <Select value={form.group_id} onValueChange={(val) => setForm((f) => ({ ...f, group_id: val }))}>
              <SelectTrigger id="pf-group" className="min-h-11">
                <SelectValue placeholder={`Select ${groupLabel} *`} />
              </SelectTrigger>
              <SelectContent>
                {groups.map((group) => (
                  <SelectItem key={group._id} value={group._id}>{group.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="pf-name" className="sr-only">Name</Label>
              <Input id="pf-name" required placeholder="Name *" value={form.name} onChange={set("name")} className="min-h-11" />
            </div>
            <div>
              <Label htmlFor="pf-class" className="sr-only">Class</Label>
              <Input id="pf-class" required placeholder="Class *" value={form.class} onChange={set("class")} className="min-h-11" />
            </div>
            <div>
              <Label htmlFor="pf-admission" className="sr-only">Admission No</Label>
              <Input id="pf-admission" placeholder="Admission No" value={form.admission_no} onChange={set("admission_no")} className="min-h-11" />
            </div>
            <div>
              <Label htmlFor="pf-phone" className="sr-only">Phone</Label>
              <Input id="pf-phone" placeholder="Phone" value={form.phone} onChange={set("phone")} className="min-h-11" />
            </div>
            <div>
              <Label htmlFor="pf-email" className="sr-only">Email</Label>
              <Input id="pf-email" type="email" placeholder="Email" value={form.email} onChange={set("email")} className="min-h-11" />
            </div>
            <div>
              <Label htmlFor="pf-gender" className="sr-only">Gender</Label>
              <Select value={form.gender} onValueChange={(val) => setForm((f) => ({ ...f, gender: val }))}>
                <SelectTrigger id="pf-gender" className="min-h-11">
                  <SelectValue placeholder="Gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {initial && (
            <div>
              <Label htmlFor="pf-status" className="mb-1 block text-xs text-muted-foreground">Status</Label>
              {lifecycleLocked ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2.5">
                  <Badge variant={getParticipantStatusMeta(initial.status).badge}>
                    {getParticipantStatusMeta(initial.status).label}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    Use the Change status action to update withdrawn or disqualified participants.
                  </span>
                </div>
              ) : (
                <Select
                  value={form.status || "active"}
                  onValueChange={(val) => setForm((f) => ({ ...f, status: val }))}
                >
                  <SelectTrigger id="pf-status" className="min-h-11">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            <Button type="button" variant="outline" className="min-h-11" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving} className="min-h-11 bg-accent-amber text-white hover:bg-accent-amber/90">
              {saving ? (<><Loader2 className="h-4 w-4 animate-spin mr-2" /> Saving…</>) : (initial ? "Save changes" : "Add participant")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
