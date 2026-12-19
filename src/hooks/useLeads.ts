"use client";
import { useState, useCallback, useEffect } from "react";
import { Lead, LeadStatus } from "@/types";

export interface LeadsQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  priority?: string;
  brokerId?: string;
  sortBy?: string;
  sortDir?: "asc" | "desc";
}

export function useLeads(initialQuery: LeadsQuery = {}) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });
  const [query, setQuery] = useState<LeadsQuery>({ page: 1, limit: 20, ...initialQuery });

  const buildParams = (q: LeadsQuery) => {
    const params = new URLSearchParams();
    if (q.page) params.set("page", String(q.page));
    if (q.limit) params.set("limit", String(q.limit));
    if (q.search) params.set("search", q.search);
    if (q.status && q.status !== "ALL") params.set("status", q.status);
    if (q.priority && q.priority !== "ALL") params.set("priority", q.priority);
    if (q.brokerId && q.brokerId !== "all") params.set("brokerId", q.brokerId);
    if (q.sortBy) params.set("sortBy", q.sortBy);
    if (q.sortDir) params.set("sortDir", q.sortDir);
    return params.toString();
  };

  const fetchLeads = useCallback(async (override?: LeadsQuery) => {
    const q = override ?? query;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/leads?${buildParams(q)}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to fetch leads");
      }
      setLeads(json.data);
      if (json.meta) setMeta(json.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load leads");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    let active = true;
    fetch(`/api/leads?${buildParams(query)}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (!json.success) {
          setError(json.error || "Failed to fetch leads");
        } else {
          setLeads(json.data);
          if (json.meta) setMeta(json.meta);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Failed to load leads");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);

  const addLead = useCallback(async (payload: Record<string, unknown>) => {
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || "Failed to create lead");
    }
    setLeads((prev) => [json.data, ...prev]);
    setMeta((m) => ({ ...m, total: m.total + 1 }));
    return json.data as Lead;
  }, []);

  const updateLead = useCallback(async (id: string, payload: Record<string, unknown>) => {
    const res = await fetch(`/api/leads/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || "Failed to update lead");
    }
    setLeads((prev) => prev.map((l) => (l.id === id ? json.data : l)));
    return json.data as Lead;
  }, []);

  const updateLeadStatus = useCallback(async (id: string, status: LeadStatus) => {
    const res = await fetch(`/api/leads/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || "Failed to update status");
    }
    setLeads((prev) => prev.map((l) => (l.id === id ? json.data : l)));
    return json.data as Lead;
  }, []);

  const assignLead = useCallback(async (id: string, brokerId: string) => {
    const res = await fetch(`/api/leads/${id}/assign`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brokerId }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || "Failed to assign lead");
    }
    setLeads((prev) => prev.map((l) => (l.id === id ? json.data : l)));
    return json.data as Lead;
  }, []);

  const deleteLead = useCallback(async (id: string) => {
    const res = await fetch(`/api/leads/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.error || "Failed to delete lead");
    }
    setLeads((prev) => prev.filter((l) => l.id !== id));
    setMeta((m) => ({ ...m, total: Math.max(0, m.total - 1) }));
  }, []);

  return {
    leads,
    loading,
    error,
    meta,
    query,
    setQuery,
    refresh: () => fetchLeads(query),
    addLead,
    updateLead,
    updateLeadStatus,
    assignLead,
    deleteLead,
  };
}
