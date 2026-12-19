"use client";
import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  IndianRupee,
  CalendarClock,
  Activity,
  Home,
} from "lucide-react";
import { Header } from "@/components/layout/Header";
import { useMobileMenuOpen } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/toast";
import { isAdminOrOps } from "@/lib/permissions/rbac";
import { formatCurrency, formatDate, formatDateTime, formatEnumLabel } from "@/lib/utils";
import { ActivityLog, BrokerSummary, FollowUp, Lead, LeadStatus, SiteVisit } from "@/types";

interface LeadDetail extends Lead {
  followUps: FollowUp[];
  siteVisits: SiteVisit[];
  activities: ActivityLog[];
}

const STATUSES: LeadStatus[] = [
  "NEW",
  "CONTACTED",
  "HOT",
  "WARM",
  "COLD",
  "CONVERTED",
  "LOST",
];

export default function LeadDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const onMobileMenuOpen = useMobileMenuOpen();
  const { user } = useAuth();
  const { toast } = useToast();
  const adminView = user ? isAdminOrOps(user.role) : false;

  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [brokers, setBrokers] = useState<BrokerSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLead = async () => {
    try {
      const res = await fetch(`/api/leads/${id}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setLead(json.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLead();
    if (adminView) {
      fetch("/api/brokers?activeOnly=true&limit=100")
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res?.success) setBrokers(res.data);
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, adminView]);

  const updateStatus = async (status: LeadStatus) => {
    const res = await fetch(`/api/leads/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      toast({ title: "Lead status updated", variant: "success" });
      fetchLead();
    } else {
      toast({ title: "Failed", description: json.error, variant: "error" });
    }
  };

  const assignBroker = async (brokerId: string) => {
    const res = await fetch(`/api/leads/${id}/assign`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brokerId }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      toast({ title: "Lead assigned to broker", variant: "success" });
      fetchLead();
    } else {
      toast({ title: "Assignment failed", description: json.error, variant: "error" });
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title={lead?.name || "Lead Details"}
        subtitle={lead ? `${lead.city} · ${formatEnumLabel(lead.propertyType)}` : "Loading..."}
        onMobileMenuOpen={onMobileMenuOpen}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/leads" className="gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Link>
          </Button>
        }
      />

      <div className="flex-1 p-4 md:p-6 space-y-5">
        {loading ? (
          <div className="h-48 rounded-xl border border-border bg-card animate-pulse" />
        ) : !lead ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Lead not found or you do not have permission to view this record.
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Profile & Quick Actions */}
              <Card className="lg:col-span-2">
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">{lead.name}</CardTitle>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <Badge variant={lead.status}>{formatEnumLabel(lead.status)}</Badge>
                      <Badge variant={lead.priority}>{formatEnumLabel(lead.priority)} Priority</Badge>
                      {lead.source && <Badge variant="outline">{lead.source}</Badge>}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Select
                      value={lead.status}
                      onValueChange={(v) => updateStatus(v as LeadStatus)}
                    >
                      <SelectTrigger className="h-8 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {formatEnumLabel(s)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {adminView && brokers.length > 0 && (
                      <Select
                        value={lead.assignedBrokerId || ""}
                        onValueChange={assignBroker}
                      >
                        <SelectTrigger className="h-8 w-44 text-xs">
                          <SelectValue placeholder="Assign broker" />
                        </SelectTrigger>
                        <SelectContent>
                          {brokers.map((b) => (
                            <SelectItem key={b.id} value={b.id}>
                              {b.user.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="w-4 h-4" />
                      <span className="text-foreground">{lead.phone}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="w-4 h-4" />
                      <span className="text-foreground">{lead.email || "No email"}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <MapPin className="w-4 h-4" />
                      <span className="text-foreground">{lead.city}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <IndianRupee className="w-4 h-4" />
                      <span className="font-semibold text-foreground">
                        {formatCurrency(lead.budget)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Home className="w-4 h-4" />
                      <span className="text-foreground">
                        {formatEnumLabel(lead.propertyType)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <CalendarClock className="w-4 h-4" />
                      <span className="text-foreground">
                        Follow-up: {formatDate(lead.followUpDate)}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border">
                    <p className="text-xs font-semibold text-muted-foreground uppercase mb-1">
                      Notes & Requirements
                    </p>
                    <p className="text-sm text-foreground whitespace-pre-wrap">
                      {lead.notes || "No notes added yet."}
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Activity Timeline */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-primary" />
                    <CardTitle className="text-sm">Activity Timeline</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 max-h-80 overflow-y-auto">
                    {lead.activities.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No activity recorded yet.</p>
                    ) : (
                      lead.activities.map((a) => (
                        <div key={a.id} className="border-l-2 border-primary/30 pl-3 py-0.5">
                          <p className="text-xs font-semibold text-foreground">
                            {formatEnumLabel(a.action)}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {a.user?.name || "System"} · {formatDateTime(a.createdAt)}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Follow-ups & Site Visits */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-sm">Follow-Ups ({lead.followUps.length})</CardTitle>
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/followups">Schedule</Link>
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {lead.followUps.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No follow-ups scheduled.</p>
                  ) : (
                    lead.followUps.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/30 text-xs"
                      >
                        <div>
                          <p className="font-semibold">
                            {formatEnumLabel(f.type)} · {f.broker.user.name}
                          </p>
                          <p className="text-muted-foreground">{formatDateTime(f.scheduledAt)}</p>
                        </div>
                        <Badge variant={f.status}>{formatEnumLabel(f.status)}</Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-sm">Site Visits ({lead.siteVisits.length})</CardTitle>
                  <Button size="sm" variant="outline" asChild>
                    <Link href="/site-visits">Schedule Visit</Link>
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {lead.siteVisits.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No site visits scheduled.</p>
                  ) : (
                    lead.siteVisits.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/30 text-xs"
                      >
                        <div>
                          <p className="font-semibold">{v.property.title}</p>
                          <p className="text-muted-foreground">
                            {formatDateTime(v.visitDate)} · {v.broker.user.name}
                          </p>
                        </div>
                        <Badge variant={v.status}>{formatEnumLabel(v.status)}</Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
