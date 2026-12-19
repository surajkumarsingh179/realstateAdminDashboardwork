"use client";
import React from "react";
import Link from "next/link";
import { Lead } from "@/types";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate, formatEnumLabel, getInitials } from "@/lib/utils";
import { ArrowRight } from "lucide-react";

interface RecentLeadsProps {
  leads: Lead[];
}

export function RecentLeads({ leads }: RecentLeadsProps) {
  const recent = leads.slice(0, 6);

  return (
    <div className="bg-card border border-border rounded-xl">
      <div className="flex items-center justify-between p-5 border-b border-border">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Recent Leads</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Latest {recent.length} leads in pipeline
          </p>
        </div>
        <Link
          href="/leads"
          className="flex items-center gap-1 text-xs text-primary font-medium hover:underline"
        >
          View all <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
      {recent.length === 0 ? (
        <div className="p-8 text-center text-xs text-muted-foreground">
          No leads found yet.
        </div>
      ) : (
        <div className="divide-y divide-border">
          {recent.map((lead) => (
            <Link
              key={lead.id}
              href={`/leads/${lead.id}`}
              className="flex items-center justify-between px-5 py-3.5 hover:bg-muted/30 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-semibold text-primary">
                    {getInitials(lead.name)}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{lead.name}</p>
                  <p className="text-xs text-muted-foreground truncate">
                    {lead.city} · {formatEnumLabel(lead.propertyType)}
                    {lead.assignedBroker?.user?.name ? ` · ${lead.assignedBroker.user.name}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0 ml-3">
                <span className="text-xs font-semibold text-foreground hidden sm:block">
                  {formatCurrency(lead.budget)}
                </span>
                <Badge variant={lead.status} className="text-xs">
                  {formatEnumLabel(lead.status)}
                </Badge>
                <span className="text-xs text-muted-foreground hidden md:block">
                  {formatDate(lead.createdAt)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
