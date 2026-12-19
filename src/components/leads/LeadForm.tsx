"use client";
import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BrokerSummary, Lead } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { createLeadSchema } from "@/lib/validations/schemas";
import { formatEnumLabel } from "@/lib/utils";

type LeadFormValues = z.input<typeof createLeadSchema>;

interface LeadFormProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  lead?: Lead | null;
  mode: "add" | "edit";
  brokers?: BrokerSummary[];
  canAssign?: boolean;
}

const PROPERTY_TYPES = [
  "APARTMENT",
  "VILLA",
  "PLOT",
  "COMMERCIAL",
  "PENTHOUSE",
  "TOWNHOUSE",
] as const;

const STATUSES = ["NEW", "CONTACTED", "HOT", "WARM", "COLD", "CONVERTED", "LOST"] as const;

export function LeadForm({
  open,
  onClose,
  onSubmit,
  lead,
  mode,
  brokers = [],
  canAssign = false,
}: LeadFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(createLeadSchema),
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      budget: 5000000,
      city: "",
      propertyType: "APARTMENT",
      priority: "MEDIUM",
      status: "NEW",
      followUpDate: "",
      source: "",
      assignedBrokerId: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (lead && mode === "edit") {
      reset({
        name: lead.name,
        phone: lead.phone,
        email: lead.email || "",
        budget: Number(lead.budget),
        city: lead.city,
        propertyType: lead.propertyType,
        priority: lead.priority,
        status: lead.status,
        followUpDate: lead.followUpDate
          ? new Date(lead.followUpDate).toISOString().split("T")[0]
          : "",
        source: lead.source || "",
        assignedBrokerId: lead.assignedBrokerId || "",
        notes: lead.notes || "",
      });
    } else {
      reset({
        name: "",
        phone: "",
        email: "",
        budget: "",
        city: "",
        propertyType: "APARTMENT",
        priority: "MEDIUM",
        status: "NEW",
        followUpDate: "",
        source: "",
        assignedBrokerId: "",
        notes: "",
      });
    }
  }, [lead, mode, open, reset]);

  const propertyType = watch("propertyType");
  const priority = watch("priority");
  const status = watch("status");
  const assignedBrokerId = watch("assignedBrokerId");

  const handleFormSubmit = async (values: LeadFormValues) => {
    await onSubmit({
      ...values,
      budget: Number(values.budget),
      assignedBrokerId: values.assignedBrokerId ? values.assignedBrokerId : null,
      followUpDate: values.followUpDate ? values.followUpDate : null,
    });
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{mode === "add" ? "Add New Lead" : "Edit Lead"}</DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            {mode === "add"
              ? "Enter the lead details below to add them to your pipeline."
              : "Update the lead information below."}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4 mt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">
                Full Name <span className="text-red-500">*</span>
              </Label>
              <Input id="name" placeholder="e.g. Arjun Mehta" {...register("name")} />
              {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="phone">
                Phone <span className="text-red-500">*</span>
              </Label>
              <Input id="phone" placeholder="+91 98765 43210" {...register("phone")} />
              {errors.phone && <p className="text-xs text-red-500">{errors.phone.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="email@example.com" {...register("email")} />
              {errors.email && <p className="text-xs text-red-500">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="budget">
                Budget (₹) <span className="text-red-500">*</span>
              </Label>
              <Input id="budget" type="number" placeholder="e.g. 8500000" {...register("budget")} />
              {errors.budget && <p className="text-xs text-red-500">{errors.budget.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="city">
                City <span className="text-red-500">*</span>
              </Label>
              <Input id="city" placeholder="e.g. Mumbai" {...register("city")} />
              {errors.city && <p className="text-xs text-red-500">{errors.city.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Property Type</Label>
              <Select
                value={propertyType || "APARTMENT"}
                onValueChange={(v) => setValue("propertyType", v as LeadFormValues["propertyType"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PROPERTY_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {formatEnumLabel(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <Select
                value={priority || "MEDIUM"}
                onValueChange={(v) => setValue("priority", v as LeadFormValues["priority"])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="LOW">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select
                value={status || "NEW"}
                onValueChange={(v) => setValue("status", v as LeadFormValues["status"])}
              >
                <SelectTrigger>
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
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="followUpDate">Follow-up Date</Label>
              <Input id="followUpDate" type="date" {...register("followUpDate")} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="source">Source</Label>
              <Input id="source" placeholder="e.g. Website, Referral" {...register("source")} />
            </div>
            {canAssign && (
              <div className="space-y-1.5">
                <Label>Assign to Broker</Label>
                <Select
                  value={assignedBrokerId || "unassigned"}
                  onValueChange={(v) => setValue("assignedBrokerId", v === "unassigned" ? "" : v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Unassigned" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {brokers.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              placeholder="Any additional notes about this lead..."
              rows={3}
              {...register("notes")}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {mode === "add" ? "Add Lead" : "Save Changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
