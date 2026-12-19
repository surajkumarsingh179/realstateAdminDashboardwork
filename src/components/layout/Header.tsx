"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Bell, Search, AlertTriangle, CalendarClock } from "lucide-react";
import { MobileMenuButton } from "./Sidebar";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/utils";
import { FollowUp } from "@/types";

interface HeaderProps {
  title: string;
  subtitle?: string;
  onMobileMenuOpen: () => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  actions?: React.ReactNode;
}

export function Header({
  title,
  subtitle,
  onMobileMenuOpen,
  searchValue,
  onSearchChange,
  actions,
}: HeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [reminders, setReminders] = useState<FollowUp[]>([]);
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/followups?status=PENDING&limit=6")
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (active && res?.success && Array.isArray(res.data)) {
          setReminders(res.data);
          setNowMs(Date.now());
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const overdueCount = reminders.filter(
    (r) => nowMs > 0 && new Date(r.scheduledAt).getTime() < nowMs
  ).length;

  return (
    <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-sm border-b border-border px-4 md:px-6 py-3">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileMenuButton onClick={onMobileMenuOpen} />
          <div>
            <h1 className="text-base md:text-lg font-bold text-foreground leading-tight">{title}</h1>
            {subtitle && <p className="text-xs text-muted-foreground hidden sm:block">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-3 relative">
          {onSearchChange && (
            <div className="relative hidden sm:block">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <Input
                placeholder="Search..."
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pl-8 h-8 w-52 text-xs"
              />
            </div>
          )}
          {actions}
          <div className="relative">
            <button
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-lg hover:bg-accent transition-colors"
              aria-label="Follow-up notifications"
            >
              <Bell className="w-4 h-4 text-muted-foreground" />
              {reminders.length > 0 && (
                <span
                  className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                    overdueCount > 0 ? "bg-red-500" : "bg-amber-500"
                  }`}
                />
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-xl border border-border bg-card shadow-xl z-50 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                  <span className="text-xs font-semibold text-foreground">
                    Follow-Up Reminders ({reminders.length})
                  </span>
                  <Link
                    href="/followups"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-primary hover:underline"
                  >
                    View all
                  </Link>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-border">
                  {reminders.length === 0 ? (
                    <p className="p-4 text-xs text-muted-foreground text-center">
                      No pending follow-up reminders.
                    </p>
                  ) : (
                    reminders.map((f) => {
                      const isOverdue = nowMs > 0 && new Date(f.scheduledAt).getTime() < nowMs;
                      return (
                        <Link
                          key={f.id}
                          href="/followups"
                          onClick={() => setNotifOpen(false)}
                          className="flex items-start gap-2.5 px-4 py-3 hover:bg-muted/40 transition-colors"
                        >
                          {isOverdue ? (
                            <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                          ) : (
                            <CalendarClock className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-foreground truncate">
                              {f.lead.name} · {f.type}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {isOverdue ? "Overdue: " : "Due: "}
                              {formatDateTime(f.scheduledAt)}
                            </p>
                          </div>
                        </Link>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
