"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  TrendingUp,
  Flame,
  CheckCircle2,
  Briefcase,
  Home,
  MapPin,
  IndianRupee,
  CalendarClock,
  Activity,
  Award,
  ArrowRight,
  Percent,
} from "lucide-react";
import { Header } from "@/components/layout/Header";
import { useMobileMenuOpen } from "@/components/layout/AppShell";
import { StatCard } from "@/components/dashboard/StatCard";
import { WeeklyChart } from "@/components/dashboard/WeeklyChart";
import { MonthlyChart } from "@/components/dashboard/MonthlyChart";
import { StatusChart } from "@/components/dashboard/StatusChart";
import { RecentLeads } from "@/components/dashboard/RecentLeads";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { isAdminOrOps } from "@/lib/permissions/rbac";
import { formatCurrency, formatDateTime, formatEnumLabel } from "@/lib/utils";
import {
  ActivityLog,
  FollowUp,
  Lead,
  MonthlyTrendData,
  SiteVisit,
  StatusDistribution,
  WeeklyTrendData,
} from "@/types";

interface OverviewResponse {
  stats: {
    totalLeads: number;
    newLeads: number;
    hotLeads: number;
    convertedLeads: number;
    conversionRate: number;
    totalBrokers: number;
    activeProperties: number;
    totalSiteVisits: number;
    upcomingSiteVisitsCount: number;
    todaysFollowUpsCount: number;
    overdueFollowUpsCount: number;
    totalRevenue: number;
    totalCommission: number;
  };
  recentLeads: Lead[];
  upcomingFollowUps: FollowUp[];
  upcomingSiteVisits: SiteVisit[];
  recentActivities: ActivityLog[];
}

interface BrokerPerf {
  brokerId: string;
  name: string;
  specialization: string;
  totalLeads: number;
  convertedLeads: number;
  conversionRate: number;
  revenue: number;
}

export default function DashboardPage() {
  const onMobileMenuOpen = useMobileMenuOpen();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [weeklyTrend, setWeeklyTrend] = useState<WeeklyTrendData[]>([]);
  const [monthlyTrend, setMonthlyTrend] = useState<MonthlyTrendData[]>([]);
  const [statusDist, setStatusDist] = useState<StatusDistribution[]>([]);
  const [leaderboard, setLeaderboard] = useState<BrokerPerf[]>([]);
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [ovRes, leadsRes, brokersRes] = await Promise.all([
          fetch("/api/analytics/overview"),
          fetch("/api/analytics/leads"),
          fetch("/api/analytics/brokers"),
        ]);

        const [ovJson, leadsJson, brokersJson] = await Promise.all([
          ovRes.json(),
          leadsRes.json(),
          brokersRes.json(),
        ]);

        if (!active) return;
        setNowMs(Date.now());
        if (ovJson.success) setOverview(ovJson.data);
        if (leadsJson.success) {
          setWeeklyTrend(leadsJson.data.weeklyTrend || []);
          setMonthlyTrend(leadsJson.data.monthlyTrend || []);
          setStatusDist(leadsJson.data.statusDistribution || []);
        }
        if (brokersJson.success) setLeaderboard(brokersJson.data || []);
      } catch (e) {
        console.error("Failed to load dashboard:", e);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const adminView = user ? isAdminOrOps(user.role) : false;
  const s = overview?.stats;

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title={adminView ? "Executive Dashboard" : "Broker Dashboard"}
        subtitle={`Pipeline overview — ${new Date().toLocaleDateString("en-IN", {
          weekday: "long",
          year: "numeric",
          month: "long",
          day: "numeric",
        })}`}
        onMobileMenuOpen={onMobileMenuOpen}
      />

      <div className="flex-1 p-4 md:p-6 space-y-6">
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-28 rounded-xl border border-border bg-card animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            {/* KPI Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
              <StatCard
                title={adminView ? "Total Leads" : "My Total Leads"}
                value={s?.totalLeads ?? 0}
                subtitle="Active pipeline"
                icon={Users}
                iconColor="text-indigo-600"
                iconBg="bg-indigo-50"
                delay={0}
              />
              <StatCard
                title="New Leads"
                value={s?.newLeads ?? 0}
                subtitle="Awaiting first touch"
                icon={TrendingUp}
                iconColor="text-blue-600"
                iconBg="bg-blue-50"
                delay={60}
              />
              <StatCard
                title="Hot Leads"
                value={s?.hotLeads ?? 0}
                subtitle="High intent buyers"
                icon={Flame}
                iconColor="text-red-500"
                iconBg="bg-red-50"
                delay={120}
              />
              <StatCard
                title="Converted"
                value={s?.convertedLeads ?? 0}
                subtitle={`${s?.conversionRate ?? 0}% conversion rate`}
                icon={CheckCircle2}
                iconColor="text-emerald-600"
                iconBg="bg-emerald-50"
                delay={180}
              />

              {adminView ? (
                <>
                  <StatCard
                    title="Total Brokers"
                    value={s?.totalBrokers ?? 0}
                    subtitle="Active team members"
                    icon={Briefcase}
                    iconColor="text-violet-600"
                    iconBg="bg-violet-50"
                    delay={240}
                  />
                  <StatCard
                    title="Active Properties"
                    value={s?.activeProperties ?? 0}
                    subtitle="Available listings"
                    icon={Home}
                    iconColor="text-amber-600"
                    iconBg="bg-amber-50"
                    delay={300}
                  />
                  <StatCard
                    title="Site Visits"
                    value={s?.totalSiteVisits ?? 0}
                    subtitle={`${s?.upcomingSiteVisitsCount ?? 0} upcoming`}
                    icon={MapPin}
                    iconColor="text-cyan-600"
                    iconBg="bg-cyan-50"
                    delay={360}
                  />
                  <StatCard
                    title="Total Revenue"
                    value={formatCurrency(s?.totalRevenue ?? 0)}
                    subtitle={`Commission: ${formatCurrency(s?.totalCommission ?? 0)}`}
                    icon={IndianRupee}
                    iconColor="text-emerald-600"
                    iconBg="bg-emerald-50"
                    delay={420}
                  />
                </>
              ) : (
                <>
                  <StatCard
                    title="Today's Follow-Ups"
                    value={s?.todaysFollowUpsCount ?? 0}
                    subtitle={`${s?.overdueFollowUpsCount ?? 0} overdue`}
                    icon={CalendarClock}
                    iconColor="text-amber-600"
                    iconBg="bg-amber-50"
                    delay={240}
                  />
                  <StatCard
                    title="Upcoming Visits"
                    value={s?.upcomingSiteVisitsCount ?? 0}
                    subtitle="Scheduled property tours"
                    icon={MapPin}
                    iconColor="text-cyan-600"
                    iconBg="bg-cyan-50"
                    delay={300}
                  />
                  <StatCard
                    title="Conversion Rate"
                    value={`${s?.conversionRate ?? 0}%`}
                    subtitle="Personal closing ratio"
                    icon={Percent}
                    iconColor="text-violet-600"
                    iconBg="bg-violet-50"
                    delay={360}
                  />
                  <StatCard
                    title="My Revenue"
                    value={formatCurrency(s?.totalRevenue ?? 0)}
                    subtitle={`Commission: ${formatCurrency(s?.totalCommission ?? 0)}`}
                    icon={IndianRupee}
                    iconColor="text-emerald-600"
                    iconBg="bg-emerald-50"
                    delay={420}
                  />
                </>
              )}
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <WeeklyChart
                  data={weeklyTrend}
                  title={adminView ? "Weekly Lead Trend" : "My Personal Weekly Performance"}
                />
              </div>
              <div>
                <StatusChart data={statusDist} />
              </div>
            </div>

            {adminView && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                  <MonthlyChart data={monthlyTrend} />
                </div>

                {/* Broker Performance Leaderboard */}
                <div className="bg-card border border-border rounded-xl p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-500" />
                      <h3 className="text-sm font-semibold text-foreground">Broker Leaderboard</h3>
                    </div>
                    <Link href="/brokers" className="text-xs text-primary hover:underline">
                      All brokers
                    </Link>
                  </div>
                  <div className="space-y-3 flex-1">
                    {leaderboard.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-8">
                        No broker performance data yet.
                      </p>
                    ) : (
                      leaderboard.slice(0, 5).map((b, idx) => (
                        <div
                          key={b.brokerId}
                          className="flex items-center justify-between p-2.5 rounded-lg bg-muted/30"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-[11px] font-bold flex items-center justify-center flex-shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground truncate">
                                {b.name}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {b.convertedLeads}/{b.totalLeads} converted ({b.conversionRate}%)
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-bold text-emerald-600 flex-shrink-0 ml-2">
                            {formatCurrency(b.revenue)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Lists Row: Recent Leads + Follow-Ups + Activities */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <RecentLeads leads={overview?.recentLeads || []} />

              {/* Upcoming Follow-Ups */}
              <div className="bg-card border border-border rounded-xl">
                <div className="flex items-center justify-between p-5 border-b border-border">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Upcoming Follow-Ups</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {s?.overdueFollowUpsCount ? (
                        <span className="text-red-600 font-medium">
                          {s.overdueFollowUpsCount} overdue
                        </span>
                      ) : (
                        "Scheduled client touchpoints"
                      )}
                    </p>
                  </div>
                  <Link
                    href="/followups"
                    className="flex items-center gap-1 text-xs text-primary font-medium hover:underline"
                  >
                    Manage <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
                <div className="divide-y divide-border">
                  {(overview?.upcomingFollowUps || []).length === 0 ? (
                    <p className="p-8 text-center text-xs text-muted-foreground">
                      No pending follow-ups scheduled.
                    </p>
                  ) : (
                    overview!.upcomingFollowUps.map((f) => {
                      const overdue = nowMs > 0 && new Date(f.scheduledAt).getTime() < nowMs;
                      return (
                        <div
                          key={f.id}
                          className="flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {f.lead.name}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {formatEnumLabel(f.type)} · {f.broker.user.name}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                            <Badge variant={overdue ? "MISSED" : "PENDING"} className="text-[11px]">
                              {overdue ? "Overdue" : formatDateTime(f.scheduledAt)}
                            </Badge>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Upcoming Site Visits & Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-card border border-border rounded-xl">
                <div className="flex items-center justify-between p-5 border-b border-border">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Upcoming Site Visits</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Scheduled property tours</p>
                  </div>
                  <Link
                    href="/site-visits"
                    className="flex items-center gap-1 text-xs text-primary font-medium hover:underline"
                  >
                    View all <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
                <div className="divide-y divide-border">
                  {(overview?.upcomingSiteVisits || []).length === 0 ? (
                    <p className="p-8 text-center text-xs text-muted-foreground">
                      No upcoming site visits scheduled.
                    </p>
                  ) : (
                    overview!.upcomingSiteVisits.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between px-5 py-3.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {v.property.title}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            Client: {v.lead.name} · Broker: {v.broker.user.name}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground flex-shrink-0 ml-2">
                          {formatDateTime(v.visitDate)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-card border border-border rounded-xl">
                <div className="flex items-center justify-between p-5 border-b border-border">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-primary" />
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">Recent Activity</h3>
                      <p className="text-xs text-muted-foreground mt-0.5">Audit trail</p>
                    </div>
                  </div>
                </div>
                <div className="divide-y divide-border max-h-80 overflow-y-auto">
                  {(overview?.recentActivities || []).length === 0 ? (
                    <p className="p-8 text-center text-xs text-muted-foreground">
                      No recent activity logged.
                    </p>
                  ) : (
                    overview!.recentActivities.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between px-5 py-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">
                            {formatEnumLabel(a.action)}
                          </p>
                          <p className="text-muted-foreground truncate">
                            {a.user?.name || "System"} · {a.entityType}
                          </p>
                        </div>
                        <span className="text-muted-foreground flex-shrink-0 ml-2">
                          {formatDateTime(a.createdAt)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
