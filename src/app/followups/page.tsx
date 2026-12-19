"use client";
import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Plus,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  List,
  Calendar as CalendarIcon,
  Trash2,
  Loader2,
} from "lucide-react";
import { Header } from "@/components/layout/Header";
import { useMobileMenuOpen } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/toast";
import { isAdminOrOps } from "@/lib/permissions/rbac";
import { formatDate, formatDateTime, formatEnumLabel } from "@/lib/utils";
import { BrokerSummary, FollowUp, FollowUpType, Lead } from "@/types";

const FOLLOWUP_TYPES: FollowUpType[] = ["CALL", "MEETING", "EMAIL", "WHATSAPP", "REMINDER"];

export default function FollowUpsPage() {
  const onMobileMenuOpen = useMobileMenuOpen();
  const { user } = useAuth();
  const { toast } = useToast();
  const adminView = user ? isAdminOrOps(user.role) : false;

  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [brokers, setBrokers] = useState<BrokerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [nowMs, setNowMs] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    leadId: "",
    brokerId: "",
    scheduledAt: "",
    type: "CALL" as FollowUpType,
    notes: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (overdueOnly) params.set("overdue", "true");

      const res = await fetch(`/api/followups?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setFollowUps(json.data);
        setNowMs(Date.now());
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, overdueOnly]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ limit: "100" });
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    if (overdueOnly) params.set("overdue", "true");

    fetch(`/api/followups?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (active && json.success) {
          setFollowUps(json.data);
          setNowMs(Date.now());
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, overdueOnly]);

  useEffect(() => {
    fetch("/api/leads?limit=100")
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.success) setLeads(res.data);
      })
      .catch(() => {});

    if (adminView) {
      fetch("/api/brokers?activeOnly=true&limit=100")
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.success) setBrokers(res.data);
        })
        .catch(() => {});
    }
  }, [adminView]);

  const overdueItems = useMemo(
    () =>
      followUps.filter(
        (f) => f.status === "PENDING" && nowMs > 0 && new Date(f.scheduledAt).getTime() < nowMs
      ),
    [followUps, nowMs]
  );

  const groupedByDate = useMemo(() => {
    const map: Record<string, FollowUp[]> = {};
    for (const f of followUps) {
      const day = new Date(f.scheduledAt).toISOString().split("T")[0];
      map[day] = map[day] || [];
      map[day].push(f);
    }
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [followUps]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/followups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: form.leadId,
          ...(form.brokerId ? { brokerId: form.brokerId } : {}),
          scheduledAt: new Date(form.scheduledAt).toISOString(),
          type: form.type,
          notes: form.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast({ title: "Error", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Follow-up scheduled", variant: "success" });
      setModalOpen(false);
      setForm({ leadId: "", brokerId: "", scheduledAt: "", type: "CALL", notes: "" });
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const markCompleted = async (id: string) => {
    const res = await fetch(`/api/followups/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "COMPLETED" }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      toast({ title: "Follow-up marked completed", variant: "success" });
      loadData();
    } else {
      toast({ title: "Failed", description: json.error, variant: "error" });
    }
  };

  const deleteFollowUp = async (id: string) => {
    const res = await fetch(`/api/followups/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.success) {
      toast({ title: "Follow-up deleted", variant: "success" });
      loadData();
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title="Follow-Ups & Reminders"
        subtitle="Schedule calls, meetings, and stay ahead of client touchpoints"
        onMobileMenuOpen={onMobileMenuOpen}
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)} className="gap-1.5">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Schedule Follow-Up</span>
          </Button>
        }
      />

      <div className="flex-1 p-4 md:p-6 space-y-5">
        {overdueItems.length > 0 && !overdueOnly && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-red-800 text-xs">
              <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0" />
              <span>
                You have <strong>{overdueItems.length}</strong> overdue follow-up
                {overdueItems.length > 1 ? "s" : ""} requiring attention.
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs border-red-300 text-red-700 hover:bg-red-100"
              onClick={() => setOverdueOnly(true)}
            >
              Show overdue
            </Button>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 w-36 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Status</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="COMPLETED">Completed</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              variant={overdueOnly ? "destructive" : "outline"}
              onClick={() => setOverdueOnly((v) => !v)}
              className="h-9"
            >
              {overdueOnly ? "Showing Overdue" : "Overdue Only"}
            </Button>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-border p-1 bg-card">
            <Button
              size="sm"
              variant={viewMode === "list" ? "default" : "ghost"}
              className="h-7 text-xs gap-1"
              onClick={() => setViewMode("list")}
            >
              <List className="w-3.5 h-3.5" /> List
            </Button>
            <Button
              size="sm"
              variant={viewMode === "calendar" ? "default" : "ghost"}
              className="h-7 text-xs gap-1"
              onClick={() => setViewMode("calendar")}
            >
              <CalendarIcon className="w-3.5 h-3.5" /> Calendar
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-card border border-border animate-pulse" />
            ))}
          </div>
        ) : followUps.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <CalendarClock className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-semibold">No follow-ups found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Schedule a call, meeting, or reminder to keep leads moving forward.
              </p>
            </CardContent>
          </Card>
        ) : viewMode === "list" ? (
          <div className="space-y-3">
            {followUps.map((f) => {
              const isOverdue =
                f.status === "PENDING" && nowMs > 0 && new Date(f.scheduledAt).getTime() < nowMs;
              return (
                <Card key={f.id}>
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-foreground">{f.lead.name}</span>
                        <Badge variant="outline" className="text-[11px]">
                          {formatEnumLabel(f.type)}
                        </Badge>
                        <Badge variant={isOverdue ? "MISSED" : f.status} className="text-[11px]">
                          {isOverdue ? "Overdue" : formatEnumLabel(f.status)}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(f.scheduledAt)} · Broker: {f.broker.user.name} ·{" "}
                        {f.lead.phone}
                      </p>
                      {f.notes && <p className="text-xs text-foreground/80">{f.notes}</p>}
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      {f.status === "PENDING" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs gap-1 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                          onClick={() => markCompleted(f.id)}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Complete
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 hover:text-red-500"
                        onClick={() => deleteFollowUp(f.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {groupedByDate.map(([dateKey, items]) => (
              <Card key={dateKey}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center justify-between">
                    <span>{formatDate(dateKey)}</span>
                    <Badge variant="secondary">{items.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {items.map((f) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded-lg bg-muted/30 text-xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{f.lead.name}</p>
                        <p className="text-muted-foreground">
                          {formatEnumLabel(f.type)} ·{" "}
                          {new Date(f.scheduledAt).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <Badge variant={f.status}>{formatEnumLabel(f.status)}</Badge>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={(o) => !o && setModalOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Follow-Up</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Lead *</Label>
              <Select
                value={form.leadId}
                onValueChange={(v) => setForm({ ...form, leadId: v })}
              >
                <SelectTrigger><SelectValue placeholder="Select a lead" /></SelectTrigger>
                <SelectContent>
                  {leads.map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.name} ({l.city})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {adminView && (
              <div className="space-y-1.5">
                <Label>Broker</Label>
                <Select
                  value={form.brokerId}
                  onValueChange={(v) => setForm({ ...form, brokerId: v })}
                >
                  <SelectTrigger><SelectValue placeholder="Use lead's assigned broker" /></SelectTrigger>
                  <SelectContent>
                    {brokers.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select
                  value={form.type}
                  onValueChange={(v) => setForm({ ...form, type: v as FollowUpType })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FOLLOWUP_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{formatEnumLabel(t)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Date & Time *</Label>
                <Input
                  required
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Call agenda or reminder details..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !form.leadId}>
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Schedule
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
