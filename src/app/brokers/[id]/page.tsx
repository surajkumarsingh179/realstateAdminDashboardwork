"use client";
import React, { useEffect, useState, use } from "react";
import Link from "next/link";
import { ArrowLeft, Activity } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { useMobileMenuOpen } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDateTime, formatEnumLabel } from "@/lib/utils";
import { ActivityLog, Lead, SiteVisit } from "@/types";

interface BrokerDetail {
  id: string;
  phone: string;
  specialization: string;
  experience: number;
  user: { id: string; name: string; email: string; isActive: boolean };
  leads: Lead[];
  siteVisits: SiteVisit[];
  activities: ActivityLog[];
}

export default function BrokerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const onMobileMenuOpen = useMobileMenuOpen();
  const [broker, setBroker] = useState<BrokerDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/brokers/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.success) setBroker(res.data);
      })
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title={broker?.user.name || "Broker Profile"}
        subtitle={broker?.specialization || "Performance & assigned pipeline"}
        onMobileMenuOpen={onMobileMenuOpen}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/brokers" className="gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </Link>
          </Button>
        }
      />

      <div className="flex-1 p-4 md:p-6 space-y-5">
        {loading ? (
          <div className="h-48 rounded-xl border border-border bg-card animate-pulse" />
        ) : !broker ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              Broker profile not found.
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-sm">Assigned Leads ({broker.leads.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {broker.leads.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No leads currently assigned.</p>
                ) : (
                  broker.leads.map((l) => (
                    <Link
                      key={l.id}
                      href={`/leads/${l.id}`}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-foreground">{l.name}</p>
                        <p className="text-muted-foreground">{l.city} · {formatCurrency(l.budget)}</p>
                      </div>
                      <Badge variant={l.status}>{formatEnumLabel(l.status)}</Badge>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  <CardTitle className="text-sm">Recent Broker Activity</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 max-h-96 overflow-y-auto">
                {broker.activities.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No activity recorded.</p>
                ) : (
                  broker.activities.map((a) => (
                    <div key={a.id} className="border-l-2 border-primary/30 pl-3">
                      <p className="text-xs font-semibold">{formatEnumLabel(a.action)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {a.entityType} · {formatDateTime(a.createdAt)}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
