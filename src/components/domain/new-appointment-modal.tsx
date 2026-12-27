"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { isActingBarber } from "@/lib/auth/roles";
import { createStaffBooking } from "@/lib/bookings/actions";
import { bookableHours, closingMins, hhmmToMins, leaveOn, openingMins } from "@/lib/roster";
import { useAppStore } from "@/lib/store/app-store";
import { formatDate, todayIso } from "@/lib/utils";

const emptyNewBooking = () => ({
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  serviceId: "",
  staffId: "",
  date: todayIso(),
  time: "10:00",
});

/** The owner or the counter books someone in, by phone or at the desk. */
export function NewAppointmentModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const branchId = useAppStore((s) => s.branchId);
  const branch = useAppStore((s) => s.branches.find((b) => b.id === branchId));
  const services = useAppStore((s) => s.services);
  const staffList = useAppStore((s) => s.staff);
  const roster = useAppStore((s) => s.roster);
  const leaves = useAppStore((s) => s.leaves);
  const graceMins = useAppStore((s) => s.opsRules.gracePeriodMins);
  const addBooking = useAppStore((s) => s.addBooking);

  const [creating, setCreating] = useState(false);
  const [newBooking, setNewBooking] = useState(emptyNewBooking);

  // Only barbers actually working on the chosen date can be booked — rostered
  // for it, or (for today) already clocked in.
  const bookableBarbers = staffList.filter(
    (s) =>
      isActingBarber(s) &&
      s.branchId === branchId &&
      s.active &&
      ((branch &&
        !!newBooking.date &&
        bookableHours(
          branch,
          roster[s.id],
          newBooking.date,
          !!leaveOn(leaves, s.id, newBooking.date),
        )) ||
        (newBooking.date === todayIso() && s.status !== "off-duty")),
  );

  // Allowed, because it may be a favour, but never by accident.
  const mins = newBooking.time ? hhmmToMins(newBooking.time) : null;
  const outsideHours =
    !!branch && mins !== null && (mins < openingMins(branch) || mins >= closingMins(branch));

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    const service = services.find((s) => s.id === newBooking.serviceId);
    if (!newBooking.customerName.trim() || !newBooking.customerPhone.trim()) {
      toast.error("Customer name and phone are required");
      return;
    }
    if (!service) {
      toast.error("Pick a service");
      return;
    }
    const staffMember = bookableBarbers.find((b) => b.id === newBooking.staffId);
    setCreating(true);
    const result = await createStaffBooking({
      branchId,
      name: newBooking.customerName,
      phone: newBooking.customerPhone,
      email: newBooking.customerEmail,
      serviceIds: [service.id],
      staffId: staffMember?.id ?? null,
      date: newBooking.date,
      time: newBooking.time,
      gracePeriodMins: graceMins,
    }).catch(() => null);
    setCreating(false);
    if (!result?.ok) {
      toast.error("Couldn't book the appointment", {
        description: result?.error ?? "Check your connection and try again",
      });
      return;
    }
    addBooking(result.data.booking);
    toast.success("Appointment booked", {
      description: `${newBooking.customerName} · ${formatDate(newBooking.date)} at ${newBooking.time}`,
    });
    onOpenChange(false);
    setNewBooking(emptyNewBooking());
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="New Appointment"
      description="Book a slot for a phone-in or walk-up customer."
    >
      <form onSubmit={handleCreateBooking} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="bk-name">Customer Name</Label>
            <Input
              id="bk-name"
              value={newBooking.customerName}
              onChange={(e) =>
                setNewBooking((f) => ({ ...f, customerName: e.target.value }))
              }
              placeholder="Full name"
              required
            />
          </div>
          <div>
            <Label htmlFor="bk-phone">Phone</Label>
            <Input
              id="bk-phone"
              value={newBooking.customerPhone}
              onChange={(e) =>
                setNewBooking((f) => ({ ...f, customerPhone: e.target.value }))
              }
              placeholder="+60 12-345 6789"
              required
            />
          </div>
        </div>
        <div>
          <Label htmlFor="bk-email">Email (for the receipt)</Label>
          <Input
            id="bk-email"
            type="email"
            value={newBooking.customerEmail}
            onChange={(e) =>
              setNewBooking((f) => ({ ...f, customerEmail: e.target.value }))
            }
            placeholder="Ask the customer — optional"
          />
        </div>
        <div>
          <Label htmlFor="bk-service">Service</Label>
          <Select
            id="bk-service"
            value={newBooking.serviceId}
            onChange={(e) =>
              setNewBooking((f) => ({ ...f, serviceId: e.target.value }))
            }
            required
          >
            <option value="">Select a service…</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.durationMins} min
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label htmlFor="bk-staff">Barber</Label>
          <Select
            id="bk-staff"
            value={newBooking.staffId}
            onChange={(e) =>
              setNewBooking((f) => ({ ...f, staffId: e.target.value }))
            }
          >
            <option value="">Any Barber</option>
            {bookableBarbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="bk-date">Date</Label>
            <Input
              id="bk-date"
              type="date"
              min={todayIso()}
              value={newBooking.date}
              onChange={(e) =>
                setNewBooking((f) => ({ ...f, date: e.target.value }))
              }
              required
            />
          </div>
          <div>
            <Label htmlFor="bk-time">Time</Label>
            <Input
              id="bk-time"
              type="time"
              value={newBooking.time}
              onChange={(e) =>
                setNewBooking((f) => ({ ...f, time: e.target.value }))
              }
              required
            />
          </div>
        </div>
        {outsideHours && (
          <p className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning)]/10 px-3 py-2 text-xs text-[var(--warning)]">
            Outside opening hours ({branch.openHours}). You can still book it.
          </p>
        )}
        <Button type="submit" className="w-full" size="lg" loading={creating}>
          {creating ? "Booking…" : "Book Appointment"}
        </Button>
      </form>
    </Modal>
  );
}
