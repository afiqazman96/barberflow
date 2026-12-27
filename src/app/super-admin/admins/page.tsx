"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  MoreVertical,
  ShieldCheck,
  ShieldOff,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { useSession } from "@/components/auth/session-provider";
import { Topbar } from "@/components/layout/app-shell";
import { PageTransition } from "@/components/layout/page-transition";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useConfirm } from "@/hooks/use-confirm";
import { usePlatformStore } from "@/lib/store/platform-store";
import type { PlatformAdminEntry } from "@/lib/types";
import { formatDate, initials } from "@/lib/utils";

const emptyAddForm = { name: "", email: "" };

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Could not copy", { description: "Select the text and copy it by hand" });
  }
}

function CredentialsRow({
  label,
  value,
  mono = true,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-muted)] px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wider text-[var(--text-faint)]">{label}</p>
        <p className={`break-all text-sm ${mono ? "font-mono" : ""}`}>{value}</p>
      </div>
      <Button size="sm" variant="ghost" className="shrink-0" onClick={() => copy(value, label)} aria-label={`Copy ${label}`}>
        <Copy className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

export default function SuperAdminAdminsPage() {
  const admins = usePlatformStore((s) => s.admins);
  const addPlatformAdmin = usePlatformStore((s) => s.addPlatformAdmin);
  const resetPlatformAdminPassword = usePlatformStore((s) => s.resetPlatformAdminPassword);
  const setPlatformAdminActive = usePlatformStore((s) => s.setPlatformAdminActive);
  const session = useSession();
  const confirm = useConfirm();

  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState(emptyAddForm);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reveal, setReveal] = useState(false);
  const [credentials, setCredentials] = useState<{
    title: string;
    email: string;
    tempPassword: string;
  } | null>(null);

  async function handleAddAdmin() {
    if (!addForm.name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (!addForm.email.trim()) {
      toast.error("Email is required");
      return;
    }
    const result = await addPlatformAdmin({
      name: addForm.name.trim(),
      email: addForm.email.trim(),
    });
    if (!result.ok) {
      toast.error("Could not create the admin login", { description: result.error });
      return;
    }
    setAddOpen(false);
    setAddForm(emptyAddForm);
    setReveal(true);
    setCredentials({
      title: "Admin invited",
      email: result.admin.email,
      tempPassword: result.tempPassword,
    });
    toast.success("Admin invited", { description: result.admin.email });
  }

  async function handleResetPassword(admin: PlatformAdminEntry) {
    setSelectedId(null);
    const result = await resetPlatformAdminPassword(admin.id);
    if (!result.ok) {
      toast.error("Could not reset the password", { description: result.error });
      return;
    }
    setReveal(true);
    setCredentials({
      title: "New temporary password",
      email: admin.email,
      tempPassword: result.tempPassword,
    });
    toast.success("Password reset", { description: admin.email });
  }

  function handleToggleActive(admin: PlatformAdminEntry) {
    setSelectedId(null);
    const next = !admin.active;
    if (!next) {
      confirm.ask({
        title: `Disable ${admin.name}?`,
        description: "They will be signed out and blocked from signing in until re-enabled.",
        confirmLabel: "Disable",
        run: () => void applyToggleActive(admin, next),
      });
      return;
    }
    void applyToggleActive(admin, next);
  }

  async function applyToggleActive(admin: PlatformAdminEntry, next: boolean) {
    const result = await setPlatformAdminActive(admin.id, next);
    if (!result.ok) {
      toast.error("Could not update the login", { description: result.error });
      return;
    }
    toast.success(next ? "Admin enabled" : "Admin disabled", {
      description: next ? `${admin.name} can sign in again` : `${admin.name} cannot sign in`,
    });
  }

  const selected = admins.find((a) => a.id === selectedId) ?? null;
  const selectedIsSelf =
    !!selected && selected.email.toLowerCase() === session.email?.toLowerCase();

  return (
    <>
      <Topbar
        title="Admins"
        actions={
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Invite Admin
          </Button>
        }
      />
      <PageTransition>
        <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
          <p className="text-sm text-[var(--text-muted)]">
            Everyone with their own login to this console — so the platform
            isn&apos;t run from a single shared account.
          </p>

          <Card className="overflow-hidden p-0">
            {admins.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No admins yet"
                description="Invite the first login beyond your own."
                className="py-10"
              />
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {admins.map((admin, i) => {
                  const isSelf = admin.email.toLowerCase() === session.email?.toLowerCase();
                  return (
                    <motion.div
                      key={admin.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: Math.min(i * 0.02, 0.4) }}
                      className="flex items-center gap-4 px-4 py-3.5"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--gold)]/15 font-display text-xs font-semibold text-[var(--gold-soft)]">
                        {initials(admin.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-medium">{admin.name}</p>
                          {isSelf && <Badge variant="info">You</Badge>}
                          <Badge variant={admin.active ? "success" : "danger"}>
                            {admin.active ? "Active" : "Disabled"}
                          </Badge>
                        </div>
                        <p className="truncate text-xs text-[var(--text-faint)]">
                          {admin.email} · joined {formatDate(admin.createdAt)}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="shrink-0"
                        aria-label={`Actions for ${admin.name}`}
                        onClick={() => setSelectedId(admin.id)}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </PageTransition>

      <Modal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Invite Admin"
        description="Give them their own login to this console"
        className="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <Label>Name</Label>
            <Input
              value={addForm.name}
              onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
              placeholder="Jane Lim"
            />
          </div>
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              value={addForm.email}
              onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
              placeholder="jane@barberflow.my"
            />
          </div>
          <p className="text-xs text-[var(--text-faint)]">
            A temporary password is generated and shown once — pass it on yourself.
          </p>
          <Button className="w-full" onClick={() => void handleAddAdmin()}>
            Send Invite
          </Button>
        </div>
      </Modal>

      <Modal
        open={!!credentials}
        onOpenChange={(open) => !open && setCredentials(null)}
        title={credentials?.title}
      >
        {credentials && (
          <div className="space-y-3">
            <CredentialsRow label="Email" value={credentials.email} mono={false} />
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-muted)] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-faint)]">
                  Temporary password
                </p>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-sm tracking-wide">
                    {reveal ? credentials.tempPassword : "••••-••••-••••"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReveal((v) => !v)}
                    className="text-[var(--text-faint)] hover:text-[var(--text)]"
                    aria-label={reveal ? "Hide password" : "Show password"}
                  >
                    {reveal ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="shrink-0"
                onClick={() => copy(credentials.tempPassword, "Password")}
                aria-label="Copy password"
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </div>
            <p className="text-xs text-[var(--text-faint)]">
              Not stored — if it&apos;s lost, reset the password to issue a new one.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={!!selected}
        onOpenChange={(open) => !open && setSelectedId(null)}
        title={selected?.name}
        description={selected?.email}
      >
        {selected && (
          <div className="space-y-2">
            <Button
              variant="secondary"
              className="w-full justify-start"
              onClick={() => void handleResetPassword(selected)}
            >
              <KeyRound className="h-4 w-4" />
              Reset password
            </Button>
            <Button
              variant="secondary"
              className="w-full justify-start"
              disabled={selectedIsSelf}
              onClick={() => handleToggleActive(selected)}
              title={selectedIsSelf ? "You cannot disable your own account" : undefined}
            >
              {selected.active ? (
                <>
                  <ShieldOff className="h-4 w-4 text-[var(--danger)]" />
                  Disable
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
                  Enable
                </>
              )}
            </Button>
            {selectedIsSelf && (
              <p className="px-1 text-xs text-[var(--text-faint)]">
                You cannot disable your own account — ask another admin to do it.
              </p>
            )}
          </div>
        )}
      </Modal>

      {confirm.node}
    </>
  );
}
