"use client";
import React, { useEffect, useState, useCallback } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  IndianRupee,
  Plus,
  Send,
  Activity,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Header } from "@/components/layout/Header";
import { useMobileMenuOpen } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { canManageTransactions } from "@/lib/permissions/rbac";
import { formatCurrency, formatDateTime, formatEnumLabel } from "@/lib/utils";
import { ActivityLog, Lead, Property } from "@/types";

interface RevenueMonth {
  month: string;
  revenue: number;
  commission: number;
  deals: number;
}

interface TransactionItem {
  id: string;
  amount: string;
  commission: string;
  status: string;
  transactionDate: string;
  lead: { name: string };
  property: { title: string; listingType: string };
  broker: { user: { name: string } };
}

interface BrokerPerf {
  brokerId: string;
  name: string;
  totalLeads: number;
  convertedLeads: number;
  conversionRate: number;
  completedVisits: number;
  revenue: number;
  commission: number;
}

export default function AnalyticsPage() {
  const onMobileMenuOpen = useMobileMenuOpen();
  const { user } = useAuth();
  const { toast } = useToast();
  const canRecordTx = user ? canManageTransactions(user.role) : false;

  const [loading, setLoading] = useState(true);
  const [monthlyRevenue, setMonthlyRevenue] = useState<RevenueMonth[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [brokerStats, setBrokerStats] = useState<BrokerPerf[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [totalCommission, setTotalCommission] = useState(0);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [savingTx, setSavingTx] = useState(false);
  const [txForm, setTxForm] = useState({
    leadId: "",
    propertyId: "",
    amount: "",
    commission: "",
  });
  const [triggering, setTriggering] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [revRes, brkRes, logRes] = await Promise.all([
        fetch("/api/analytics/revenue"),
        fetch("/api/analytics/brokers"),
        fetch("/api/activity-logs?limit=15"),
      ]);
      const [revJson, brkJson, logJson] = await Promise.all([
        revRes.json(),
        brkRes.json(),
        logRes.json(),
      ]);

      if (revJson.success) {
        setMonthlyRevenue(revJson.data.monthlyRevenue || []);
        setTransactions(revJson.data.recentTransactions || []);
        setTotalRevenue(revJson.data.totalRevenue || 0);
        setTotalCommission(revJson.data.totalCommission || 0);
      }
      if (brkJson.success) setBrokerStats(brkJson.data || []);
      if (logJson.success) setLogs(logJson.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/analytics/revenue").then((r) => r.json()),
      fetch("/api/analytics/brokers").then((r) => r.json()),
      fetch("/api/activity-logs?limit=15").then((r) => r.json()),
    ])
      .then(([revJson, brkJson, logJson]) => {
        if (!active) return;
        if (revJson.success) {
          setMonthlyRevenue(revJson.data.monthlyRevenue || []);
          setTransactions(revJson.data.recentTransactions || []);
          setTotalRevenue(revJson.data.totalRevenue || 0);
          setTotalCommission(revJson.data.totalCommission || 0);
        }
        if (brkJson.success) setBrokerStats(brkJson.data || []);
        if (logJson.success) setLogs(logJson.data || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    if (canRecordTx) {
      Promise.all([
        fetch("/api/leads?limit=100").then((r) => (r.ok ? r.json() : null)),
        fetch("/api/properties?limit=100").then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([l, p]) => {
          if (!active) return;
          if (l?.success) setLeads(l.data);
          if (p?.success) setProperties(p.data);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [canRecordTx]);

  const handleRecordTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTx(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: txForm.leadId,
          propertyId: txForm.propertyId,
          amount: Number(txForm.amount),
          commission: Number(txForm.commission),
          status: "COMPLETED",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast({ title: "Error", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Transaction recorded", variant: "success" });
      setTxModalOpen(false);
      setTxForm({ leadId: "", propertyId: "", amount: "", commission: "" });
      loadAnalytics();
    } finally {
      setSavingTx(false);
    }
  };

  const triggerAutomation = async (endpoint: "reminders" | "daily-summary") => {
    setTriggering(endpoint);
    try {
      const res = await fetch(`/api/automation/${endpoint}`, { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast({ title: "Trigger failed", description: json.error, variant: "error" });
        return;
      }
      const wr = json.data.webhookResult;
      if (wr.dispatched) {
        toast({
          title: "n8n workflow triggered",
          description: `${wr.event} dispatched successfully.`,
          variant: "success",
        });
      } else if (!wr.configured) {
        toast({
          title: "Summary generated (n8n URL not configured)",
          description: "Configure N8N_WEBHOOK_BASE_URL to deliver automated notifications.",
          variant: "info",
        });
      } else {
        toast({
          title: "n8n dispatch returned an error",
          description: wr.reason,
          variant: "error",
        });
      }
    } finally {
      setTriggering(null);
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title="Analytics, Sales & Automation"
        subtitle="Revenue performance, broker leaderboards, transactions, and n8n triggers"
        onMobileMenuOpen={onMobileMenuOpen}
        actions={
          canRecordTx && (
            <Button size="sm" onClick={() => setTxModalOpen(true)} className="gap-1.5">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Record Deal</span>
            </Button>
          )
        }
      />

      <div className="flex-1 p-4 md:p-6 space-y-6">
        {loading ? (
          <div className="h-64 rounded-xl border border-border bg-card animate-pulse" />
        ) : (
          <>
            {/* Summary strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card>
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Closed Volume</p>
                    <p className="text-2xl font-bold mt-1">{formatCurrency(totalRevenue)}</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                    <IndianRupee className="w-5 h-5 text-emerald-600" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase">Total Commission</p>
                    <p className="text-2xl font-bold mt-1">{formatCurrency(totalCommission)}</p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5 text-indigo-600" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs text-muted-foreground uppercase mb-2">n8n Workflows</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1"
                      disabled={triggering === "reminders"}
                      onClick={() => triggerAutomation("reminders")}
                    >
                      {triggering === "reminders" ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                      Run Reminders
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1"
                      disabled={triggering === "daily-summary"}
                      onClick={() => triggerAutomation("daily-summary")}
                    >
                      {triggering === "daily-summary" ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                      Daily Summary
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Revenue chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Monthly Revenue & Commission</CardTitle>
                <CardDescription className="text-xs">Completed transactions over the last 6 months</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={monthlyRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="revenue" name="Deal Value (₹)" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="commission" name="Commission (₹)" fill="#22c55e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Broker Performance & Transactions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Broker Performance Report</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {brokerStats.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No broker metrics yet.</p>
                  ) : (
                    brokerStats.map((b) => (
                      <div
                        key={b.brokerId}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/30 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-foreground">{b.name}</p>
                          <p className="text-muted-foreground">
                            {b.convertedLeads}/{b.totalLeads} converted ({b.conversionRate}%) ·{" "}
                            {b.completedVisits} visits
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-foreground">{formatCurrency(b.revenue)}</p>
                          <p className="text-emerald-600">Comm: {formatCurrency(b.commission)}</p>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Recent Transactions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {transactions.length === 0 ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
                      <AlertCircle className="w-4 h-4" /> No transactions recorded yet.
                    </div>
                  ) : (
                    transactions.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between p-3 rounded-lg bg-muted/30 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-foreground">{t.property.title}</p>
                          <p className="text-muted-foreground">
                            Client: {t.lead.name} · Broker: {t.broker.user.name}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-foreground">{formatCurrency(t.amount)}</p>
                          <Badge variant="COMPLETED" className="text-[10px]">
                            Comm: {formatCurrency(t.commission)}
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Audit Activity Log */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  <CardTitle className="text-sm">System Audit & Activity Logs</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {logs.map((l) => (
                  <div key={l.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-foreground">
                        {formatEnumLabel(l.action)}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        on {l.entityType} ({l.entityId.slice(0, 10)}) by {l.user?.name || "System"}
                      </span>
                    </div>
                    <span className="text-muted-foreground">{formatDateTime(l.createdAt)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Record Transaction Modal */}
      <Dialog open={txModalOpen} onOpenChange={(o) => !o && setTxModalOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record Closed Deal / Transaction</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordTx} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Lead *</Label>
              <Select value={txForm.leadId} onValueChange={(v) => setTxForm({ ...txForm, leadId: v })}>
                <SelectTrigger><SelectValue placeholder="Select lead" /></SelectTrigger>
                <SelectContent>
                  {leads.map((l) => (
                    <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Property *</Label>
              <Select
                value={txForm.propertyId}
                onValueChange={(v) => setTxForm({ ...txForm, propertyId: v })}
              >
                <SelectTrigger><SelectValue placeholder="Select property" /></SelectTrigger>
                <SelectContent>
                  {properties.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Deal Amount (₹) *</Label>
                <Input
                  required
                  type="number"
                  value={txForm.amount}
                  onChange={(e) => setTxForm({ ...txForm, amount: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Commission (₹) *</Label>
                <Input
                  required
                  type="number"
                  value={txForm.commission}
                  onChange={(e) => setTxForm({ ...txForm, commission: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setTxModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingTx || !txForm.leadId || !txForm.propertyId}>
                {savingTx && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Record Deal
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
