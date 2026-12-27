"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Lock, Scissors, Shield } from "lucide-react";
import { toast } from "sonner";

import { SessionEndedNotice } from "@/components/auth/session-watch";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { signIn, signOut } from "@/lib/auth/actions";
import { useAppStore } from "@/lib/store/app-store";

/**
 * Hidden platform console — not linked from shop / customer UI.
 * Open directly: /platform
 */
export function PlatformLoginForm({ ended }: { ended: boolean }) {
  const router = useRouter();
  const setSession = useAppStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, startTransition] = useTransition();

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();

    startTransition(async () => {
      const result = await signIn(email, password);

      if (!result.ok) {
        toast.error("Invalid credentials", { description: result.error });
        return;
      }

      // Shop credentials are valid credentials — they just are not platform
      // credentials. Drop the session rather than quietly logging them into
      // their own portal from a door they should not know about.
      if (result.data.role !== "super-admin") {
        await signOut();
        toast.error("Invalid credentials", {
          description: "This account has no platform access",
        });
        return;
      }

      setSession(result.data);
      toast.success("Platform access", {
        description: `Welcome, ${result.data.name}`,
      });
      router.replace("/super-admin/dashboard");
    });
  }

  return (
    <div className="app-bg flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 text-center"
        >
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--gold)]/30 bg-gradient-to-br from-[var(--gold)]/20 to-[var(--bg-card)] shadow-[0_8px_32px_rgba(201,162,39,0.15)]">
            <Shield className="h-8 w-8 text-[var(--gold-soft)]" />
          </div>
          <p className="font-display text-xs font-semibold uppercase tracking-[0.25em] text-[var(--gold-soft)]">
            BarberFlow Platform
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight">
            Super Admin
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            Internal console · not for shop users
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="card-surface overflow-hidden p-5 md:p-7"
        >
          {ended && <SessionEndedNotice />}
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-muted)]/50 px-3 py-2.5 text-xs text-[var(--text-muted)]">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--gold-soft)]" />
            Restricted — platform admin accounts only
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label>Admin email</Label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
                placeholder="admin@barberflow.io"
              />
            </div>
            <div>
              <Label>Password</Label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="Enter platform password"
              />
            </div>
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? "Checking…" : "Enter platform"}
            </Button>
          </form>
        </motion.div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-[var(--text-faint)]">
          <Scissors className="h-3.5 w-3.5" />
          Shop team login is at{" "}
          <button
            type="button"
            className="text-[var(--text-muted)] underline-offset-2 hover:text-[var(--gold-soft)] hover:underline"
            onClick={() => router.push("/")}
          >
            /
          </button>
        </p>
      </div>
    </div>
  );
}
