"use client";
import React, { useState, useEffect } from "react";
import { Plus, Search, Filter, X, ChevronLeft, ChevronRight } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { useMobileMenuOpen } from "@/components/layout/AppShell";
import { LeadsTable } from "@/components/leads/LeadsTable";
import { LeadForm } from "@/components/leads/LeadForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLeads } from "@/hooks/useLeads";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/toast";
import { isAdminOrOps } from "@/lib/permissions/rbac";
import { BrokerSummary, Lead } from "@/types";

const STATUS_OPTIONS = [
  { value: "ALL", label: "All Status" },
  { value: "NEW", label: "New" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "HOT", label: "Hot" },
  { value: "WARM", label: "Warm" },
  { value: "COLD", label: "Cold" },
  { value: "CONVERTED", label: "Converted" },
  { value: "LOST", label: "Lost" },
];

const PRIORITY_OPTIONS = [
  { value: "ALL", label: "All Priority" },
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];

export default function LeadsPage() {
  const onMobileMenuOpen = useMobileMenuOpen();
  const { user } = useAuth();
  const { toast } = useToast();
  const adminView = user ? isAdminOrOps(user.role) : false;

  const {
    leads,
    loading,
    error,
    meta,
    query,
    setQuery,
    addLead,
    updateLead,
    deleteLead,
  } = useLeads();

  const [searchInput, setSearchInput] = useState("");
  const [brokers, setBrokers] = useState<BrokerSummary[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [formMode, setFormMode] = useState<"add" | "edit">("add");

  useEffect(() => {
    if (!adminView) return;
    fetch("/api/brokers?activeOnly=true&limit=100")
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.success) setBrokers(res.data);
      })
      .catch(() => {});
  }, [adminView]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery((prev) =>
        (prev.search ?? "") === searchInput ? prev : { ...prev, search: searchInput, page: 1 }
      );
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput, setQuery]);

  const hasActiveFilters =
    (query.status && query.status !== "ALL") ||
    (query.priority && query.priority !== "ALL") ||
    (query.brokerId && query.brokerId !== "all") ||
    Boolean(searchInput);

  const clearFilters = () => {
    setSearchInput("");
    setQuery((prev) => ({
      ...prev,
      search: "",
      status: "ALL",
      priority: "ALL",
      brokerId: "all",
      page: 1,
    }));
  };

  const handleSort = (key: string) => {
    setQuery((prev) => ({
      ...prev,
      sortBy: key,
      sortDir: prev.sortBy === key && prev.sortDir === "asc" ? "desc" : "asc",
    }));
  };

  const openAdd = () => {
    setEditingLead(null);
    setFormMode("add");
    setFormOpen(true);
  };

  const openEdit = (lead: Lead) => {
    setEditingLead(lead);
    setFormMode("edit");
    setFormOpen(true);
  };

  const handleSubmit = async (data: Record<string, unknown>) => {
    try {
      if (formMode === "edit" && editingLead) {
        await updateLead(editingLead.id, data);
        toast({ title: "Lead updated", variant: "success" });
      } else {
        await addLead(data);
        toast({ title: "Lead added", variant: "success" });
      }
    } catch (err) {
      toast({
        title: "Action failed",
        description: err instanceof Error ? err.message : "Could not save lead",
        variant: "error",
      });
      throw err;
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteLead(id);
      toast({ title: "Lead deleted", variant: "success" });
    } catch (err) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : "Could not delete lead",
        variant: "error",
      });
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title="Leads"
        subtitle={`${meta.total} total leads in pipeline`}
        onMobileMenuOpen={onMobileMenuOpen}
        actions={
          <Button size="sm" onClick={openAdd} className="gap-1.5">
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Lead</span>
          </Button>
        }
      />

      <div className="flex-1 p-4 md:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search by name, phone, city, email..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Select
              value={query.status || "ALL"}
              onValueChange={(v) => setQuery((p) => ({ ...p, status: v, page: 1 }))}
            >
              <SelectTrigger className="h-9 w-36 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={query.priority || "ALL"}
              onValueChange={(v) => setQuery((p) => ({ ...p, priority: v, page: 1 }))}
            >
              <SelectTrigger className="h-9 w-36 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITY_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {adminView && (
              <Select
                value={query.brokerId || "all"}
                onValueChange={(v) => setQuery((p) => ({ ...p, brokerId: v, page: 1 }))}
              >
                <SelectTrigger className="h-9 w-44 text-sm">
                  <SelectValue placeholder="All Brokers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Brokers</SelectItem>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {brokers.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-9 gap-1 text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </Button>
            )}
          </div>
        </div>

        {hasActiveFilters && (
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Filter className="w-3 h-3" />
            Showing {leads.length} of {meta.total} matching leads
          </p>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-card border border-border animate-pulse" />
            ))}
          </div>
        ) : (
          <LeadsTable
            leads={leads}
            onEdit={openEdit}
            onDelete={handleDelete}
            canDelete={adminView}
            sortBy={query.sortBy || "createdAt"}
            sortDir={query.sortDir || "desc"}
            onSort={handleSort}
          />
        )}

        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-muted-foreground">
              Page {meta.page} of {meta.totalPages} ({meta.total} total)
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page <= 1}
                onClick={() => setQuery((p) => ({ ...p, page: (p.page || 1) - 1 }))}
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setQuery((p) => ({ ...p, page: (p.page || 1) + 1 }))}
              >
                Next <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <LeadForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSubmit}
        lead={editingLead}
        mode={formMode}
        brokers={brokers}
        canAssign={adminView}
      />
    </div>
  );
}
