"use client";
import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, Search, Briefcase, Eye, Edit2, UserX, UserCheck, Loader2 } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { useMobileMenuOpen } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/toast";
import { canManageBrokers } from "@/lib/permissions/rbac";
import { formatCurrency, getInitials } from "@/lib/utils";
import { BrokerSummary } from "@/types";

export default function BrokersPage() {
  const onMobileMenuOpen = useMobileMenuOpen();
  const { user } = useAuth();
  const { toast } = useToast();
  const canManage = user ? canManageBrokers(user.role) : false;

  const [brokers, setBrokers] = useState<BrokerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BrokerSummary | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    specialization: "",
    experience: "2",
  });

  const loadBrokers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (search) params.set("search", search);
      const res = await fetch(`/api/brokers?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) setBrokers(json.data);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadBrokers, 250);
    return () => clearTimeout(t);
  }, [loadBrokers]);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: "", email: "", password: "", phone: "", specialization: "", experience: "2" });
    setModalOpen(true);
  };

  const openEdit = (b: BrokerSummary) => {
    setEditing(b);
    setForm({
      name: b.user.name,
      email: b.user.email,
      password: "",
      phone: b.phone,
      specialization: b.specialization,
      experience: String(b.experience),
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/brokers/${editing.id}` : "/api/brokers";
      const method = editing ? "PUT" : "POST";
      const payload = editing
        ? {
            name: form.name,
            phone: form.phone,
            specialization: form.specialization,
            experience: Number(form.experience),
          }
        : {
            ...form,
            experience: Number(form.experience),
          };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast({ title: "Error", description: json.error, variant: "error" });
        return;
      }
      toast({
        title: editing ? "Broker updated" : "Broker added",
        variant: "success",
      });
      setModalOpen(false);
      loadBrokers();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (b: BrokerSummary) => {
    const res = await fetch(`/api/brokers/${b.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !b.user.isActive }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      toast({
        title: b.user.isActive ? "Broker deactivated" : "Broker activated",
        variant: "success",
      });
      loadBrokers();
    } else {
      toast({ title: "Failed", description: json.error, variant: "error" });
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title="Brokers"
        subtitle="Manage brokerage team members, leads, and conversion metrics"
        onMobileMenuOpen={onMobileMenuOpen}
        actions={
          canManage && (
            <Button size="sm" onClick={openAdd} className="gap-1.5">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Broker</span>
            </Button>
          )
        }
      />

      <div className="flex-1 p-4 md:p-6 space-y-5">
        <div className="relative max-w-md">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, specialization..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-48 rounded-xl border border-border bg-card animate-pulse" />
            ))}
          </div>
        ) : brokers.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Briefcase className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-semibold">No brokers found</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {brokers.map((b) => (
              <Card key={b.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center flex-shrink-0">
                        {getInitials(b.user.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-foreground truncate">
                          {b.user.name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{b.user.email}</p>
                      </div>
                    </div>
                    <Badge variant={b.user.isActive ? "AVAILABLE" : "LOST"}>
                      {b.user.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>

                  <div className="text-xs space-y-1 text-muted-foreground">
                    <p><span className="font-medium text-foreground">Specialty:</span> {b.specialization}</p>
                    <p><span className="font-medium text-foreground">Phone:</span> {b.phone}</p>
                    <p><span className="font-medium text-foreground">Experience:</span> {b.experience} yrs</p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border text-center">
                    <div>
                      <p className="text-sm font-bold text-foreground">{b.metrics?.totalLeads ?? 0}</p>
                      <p className="text-[10px] text-muted-foreground">Leads</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-emerald-600">{b.metrics?.conversionRate ?? 0}%</p>
                      <p className="text-[10px] text-muted-foreground">Conv. Rate</p>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        {formatCurrency(b.metrics?.totalRevenue ?? 0)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">Revenue</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-border">
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1" asChild>
                      <Link href={`/brokers/${b.id}`}>
                        <Eye className="w-3 h-3" /> Profile
                      </Link>
                    </Button>
                    {canManage && (
                      <>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(b)}>
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => toggleActive(b)}
                          title={b.user.isActive ? "Deactivate Broker" : "Activate Broker"}
                        >
                          {b.user.isActive ? (
                            <UserX className="w-3.5 h-3.5 text-red-500" />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                          )}
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={modalOpen} onOpenChange={(o) => !o && setModalOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Broker" : "Add New Broker"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            {!editing && (
              <>
                <div className="space-y-1.5">
                  <Label>Email *</Label>
                  <Input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Temporary Password *</Label>
                  <Input
                    required
                    type="password"
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Phone *</Label>
                <Input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Experience (Years)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.experience}
                  onChange={(e) => setForm({ ...form, experience: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Specialization *</Label>
              <Input
                required
                value={form.specialization}
                onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                placeholder="Luxury Residential & Penthouses"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editing ? "Save Changes" : "Create Broker"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
