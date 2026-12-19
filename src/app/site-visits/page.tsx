"use client";
import React, { useEffect, useState, useCallback } from "react";
import { Plus, MapPin, Loader2 } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { useMobileMenuOpen } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
import { formatDateTime, formatEnumLabel } from "@/lib/utils";
import { BrokerSummary, Lead, Property, SiteVisit, SiteVisitStatus } from "@/types";

const VISIT_STATUSES: SiteVisitStatus[] = ["SCHEDULED", "COMPLETED", "CANCELLED", "NO_SHOW"];

export default function SiteVisitsPage() {
  const onMobileMenuOpen = useMobileMenuOpen();
  const { user } = useAuth();
  const { toast } = useToast();
  const adminView = user ? isAdminOrOps(user.role) : false;

  const [visits, setVisits] = useState<SiteVisit[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [brokers, setBrokers] = useState<BrokerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    leadId: "",
    propertyId: "",
    brokerId: "",
    visitDate: "",
    notes: "",
  });

  const loadVisits = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      const res = await fetch(`/api/site-visits?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) setVisits(json.data);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ limit: "100" });
    if (statusFilter !== "ALL") params.set("status", statusFilter);
    fetch(`/api/site-visits?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (active && json.success) setVisits(json.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  useEffect(() => {
    Promise.all([
      fetch("/api/leads?limit=100").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/properties?limit=100").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([leadsRes, propRes]) => {
        if (leadsRes?.success) setLeads(leadsRes.data);
        if (propRes?.success) setProperties(propRes.data);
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

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/site-visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: form.leadId,
          propertyId: form.propertyId,
          ...(form.brokerId ? { brokerId: form.brokerId } : {}),
          visitDate: new Date(form.visitDate).toISOString(),
          notes: form.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast({ title: "Error", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Site visit scheduled", variant: "success" });
      setModalOpen(false);
      setForm({ leadId: "", propertyId: "", brokerId: "", visitDate: "", notes: "" });
      loadVisits();
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id: string, status: SiteVisitStatus) => {
    const res = await fetch(`/api/site-visits/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      toast({ title: "Visit status updated", variant: "success" });
      loadVisits();
    } else {
      toast({ title: "Update failed", description: json.error, variant: "error" });
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title="Site Visits"
        subtitle="Schedule and track client property inspections"
        onMobileMenuOpen={onMobileMenuOpen}
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)} className="gap-1.5">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Schedule Visit</span>
          </Button>
        }
      />

      <div className="flex-1 p-4 md:p-6 space-y-5">
        <div className="flex gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9 w-40 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Status</SelectItem>
              {VISIT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{formatEnumLabel(s)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl bg-card border border-border animate-pulse" />
            ))}
          </div>
        ) : visits.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <MapPin className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-semibold">No site visits scheduled</p>
              <p className="text-xs text-muted-foreground mt-1">
                Schedule a property tour for a lead to get started.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {visits.map((v) => (
              <Card key={v.id}>
                <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">
                        {v.property.title}
                      </span>
                      <Badge variant={v.status}>{formatEnumLabel(v.status)}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Client: <strong className="text-foreground">{v.lead.name}</strong> ({v.lead.phone}) ·
                      Broker: {v.broker.user.name} · {formatDateTime(v.visitDate)}
                    </p>
                    {v.notes && <p className="text-xs text-foreground/80">{v.notes}</p>}
                  </div>

                  <Select
                    value={v.status}
                    onValueChange={(val) => updateStatus(v.id, val as SiteVisitStatus)}
                  >
                    <SelectTrigger className="h-8 w-36 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VISIT_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>{formatEnumLabel(s)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={(o) => !o && setModalOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Schedule Site Visit</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSchedule} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Lead *</Label>
              <Select value={form.leadId} onValueChange={(v) => setForm({ ...form, leadId: v })}>
                <SelectTrigger><SelectValue placeholder="Select lead" /></SelectTrigger>
                <SelectContent>
                  {leads.map((l) => (
                    <SelectItem key={l.id} value={l.id}>{l.name} ({l.city})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Property *</Label>
              <Select
                value={form.propertyId}
                onValueChange={(v) => setForm({ ...form, propertyId: v })}
              >
                <SelectTrigger><SelectValue placeholder="Select property" /></SelectTrigger>
                <SelectContent>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title} ({p.city})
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
                      <SelectItem key={b.id} value={b.id}>{b.user.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Visit Date & Time *</Label>
              <Input
                required
                type="datetime-local"
                value={form.visitDate}
                onChange={(e) => setForm({ ...form, visitDate: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Meeting point, keys info, or client preferences..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving || !form.leadId || !form.propertyId}>
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Schedule Visit
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
