"use client";
import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Search,
  Home,
  MapPin,
  BedDouble,
  Bath,
  Maximize2,
  Edit2,
  Trash2,
  Upload,
  Loader2,
  X,
} from "lucide-react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/toast";
import { canManageProperties } from "@/lib/permissions/rbac";
import { formatCurrency, formatEnumLabel } from "@/lib/utils";
import { ListingType, Property, PropertyStatus, PropertyType } from "@/types";

const PROPERTY_TYPES: PropertyType[] = [
  "APARTMENT",
  "VILLA",
  "PLOT",
  "COMMERCIAL",
  "PENTHOUSE",
  "TOWNHOUSE",
];

const PROPERTY_STATUSES: PropertyStatus[] = [
  "AVAILABLE",
  "RESERVED",
  "SOLD",
  "RENTED",
  "OFF_MARKET",
];

interface PropertyFormState {
  title: string;
  description: string;
  propertyType: PropertyType;
  listingType: ListingType;
  price: string;
  city: string;
  address: string;
  bedrooms: string;
  bathrooms: string;
  area: string;
  status: PropertyStatus;
  images: string[];
}

const EMPTY_PROP: PropertyFormState = {
  title: "",
  description: "",
  propertyType: "APARTMENT",
  listingType: "SALE",
  price: "",
  city: "",
  address: "",
  bedrooms: "3",
  bathrooms: "2",
  area: "",
  status: "AVAILABLE",
  images: [],
};

export default function PropertiesPage() {
  const onMobileMenuOpen = useMobileMenuOpen();
  const { user } = useAuth();
  const { toast } = useToast();
  const canManage = user ? canManageProperties(user.role) : false;

  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [propertyType, setPropertyType] = useState("ALL");
  const [listingType, setListingType] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [maxPrice, setMaxPrice] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  const [form, setForm] = useState<PropertyFormState>(EMPTY_PROP);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [detailProperty, setDetailProperty] = useState<Property | null>(null);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (search) params.set("search", search);
      if (propertyType !== "ALL") params.set("propertyType", propertyType);
      if (listingType !== "ALL") params.set("listingType", listingType);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (maxPrice) params.set("maxPrice", maxPrice);

      const res = await fetch(`/api/properties?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success) {
        setProperties(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, [search, propertyType, listingType, statusFilter, maxPrice]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadProperties();
    }, 250);
    return () => clearTimeout(t);
  }, [loadProperties]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_PROP);
    setModalOpen(true);
  };

  const openEdit = (p: Property) => {
    setEditing(p);
    setForm({
      title: p.title,
      description: p.description,
      propertyType: p.propertyType,
      listingType: p.listingType,
      price: String(p.price),
      city: p.city,
      address: p.address,
      bedrooms: String(p.bedrooms),
      bathrooms: String(p.bathrooms),
      area: String(p.area),
      status: p.status,
      images: p.images || [],
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast({
          title: "Upload unavailable",
          description: json.error || "Could not upload image",
          variant: "error",
        });
        return;
      }
      setForm((prev) => ({ ...prev, images: [...prev.images, json.data.url] }));
      toast({ title: "Image uploaded", variant: "success" });
    } catch {
      toast({ title: "Upload failed", variant: "error" });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const addImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    try {
      new URL(url);
      setForm((prev) => ({ ...prev, images: [...prev.images, url] }));
      setImageUrlInput("");
    } catch {
      toast({ title: "Invalid image URL", variant: "error" });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        bedrooms: Number(form.bedrooms || 0),
        bathrooms: Number(form.bathrooms || 0),
        area: Number(form.area),
      };
      const url = editing ? `/api/properties/${editing.id}` : "/api/properties";
      const method = editing ? "PUT" : "POST";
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
        title: editing ? "Property updated" : "Property added",
        variant: "success",
      });
      setModalOpen(false);
      loadProperties();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/properties/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.success) {
      toast({ title: "Property deleted", variant: "success" });
      loadProperties();
    } else {
      toast({ title: "Delete failed", description: json.error, variant: "error" });
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title="Properties"
        subtitle={`${properties.length} properties matching current filters`}
        onMobileMenuOpen={onMobileMenuOpen}
        actions={
          canManage && (
            <Button size="sm" onClick={openAdd} className="gap-1.5">
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Property</span>
            </Button>
          )
        }
      />

      <div className="flex-1 p-4 md:p-6 space-y-5">
        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              placeholder="Search title, city, address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
          <Select value={propertyType} onValueChange={setPropertyType}>
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {PROPERTY_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {formatEnumLabel(t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={listingType} onValueChange={setListingType}>
            <SelectTrigger className="h-9 text-sm">
              <SelectValue placeholder="Sale / Rent" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Sale & Rent</SelectItem>
              <SelectItem value="SALE">For Sale</SelectItem>
              <SelectItem value="RENT">For Rent</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Status</SelectItem>
                {PROPERTY_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {formatEnumLabel(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="number"
              placeholder="Max ₹"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="h-9 text-sm w-28"
            />
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-64 rounded-xl border border-border bg-card animate-pulse" />
            ))}
          </div>
        ) : properties.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Home className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm font-semibold">No properties found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Try adjusting filters or add a new property listing.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {properties.map((p) => (
              <Card key={p.id} className="overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                <div
                  className="h-44 bg-muted relative cursor-pointer"
                  onClick={() => setDetailProperty(p)}
                >
                  {p.images?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.images[0]}
                      alt={p.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground">
                      <Home className="w-8 h-8 opacity-40" />
                      <span className="text-[11px] mt-1">{formatEnumLabel(p.propertyType)}</span>
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    <Badge variant={p.status}>{formatEnumLabel(p.status)}</Badge>
                    <Badge variant="secondary">{p.listingType === "SALE" ? "Sale" : "Rent"}</Badge>
                  </div>
                </div>

                <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className="font-semibold text-sm text-foreground line-clamp-1 cursor-pointer hover:text-primary"
                        onClick={() => setDetailProperty(p)}
                      >
                        {p.title}
                      </h3>
                      <span className="text-sm font-bold text-primary flex-shrink-0">
                        {formatCurrency(p.price)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3" /> {p.city} · {p.address}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-muted-foreground">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <BedDouble className="w-3.5 h-3.5" /> {p.bedrooms}
                      </span>
                      <span className="flex items-center gap-1">
                        <Bath className="w-3.5 h-3.5" /> {p.bathrooms}
                      </span>
                      <span className="flex items-center gap-1">
                        <Maximize2 className="w-3.5 h-3.5" /> {Number(p.area)} sq.ft
                      </span>
                    </div>
                    {canManage && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(p)}>
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 hover:text-red-500"
                          onClick={() => setDeleteId(p.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Property Modal */}
      <Dialog open={modalOpen} onOpenChange={(o) => !o && setModalOpen(false)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Property" : "Add New Property"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 mt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Property Title *</Label>
                <Input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Sea-Facing 3BHK Sky Residence"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Property Type</Label>
                <Select
                  value={form.propertyType}
                  onValueChange={(v) => setForm({ ...form, propertyType: v as PropertyType })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROPERTY_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{formatEnumLabel(t)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Listing Type</Label>
                <Select
                  value={form.listingType}
                  onValueChange={(v) => setForm({ ...form, listingType: v as ListingType })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SALE">For Sale</SelectItem>
                    <SelectItem value="RENT">For Rent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Price (₹) *</Label>
                <Input
                  required
                  type="number"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="9500000"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v as PropertyStatus })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROPERTY_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>{formatEnumLabel(s)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>City *</Label>
                <Input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Mumbai"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Area (sq.ft) *</Label>
                <Input
                  required
                  type="number"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  placeholder="1850"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Address *</Label>
                <Input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Pali Hill, Bandra West"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Bedrooms</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.bedrooms}
                  onChange={(e) => setForm({ ...form, bedrooms: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Bathrooms</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.bathrooms}
                  onChange={(e) => setForm({ ...form, bathrooms: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Description *</Label>
              <Textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe property highlights, amenities, and connectivity..."
              />
            </div>

            {/* Image Upload / URLs */}
            <div className="space-y-2">
              <Label>Property Images (Cloudinary Upload or URL)</Label>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-input bg-background text-xs font-medium cursor-pointer hover:bg-accent">
                  {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Upload to Cloudinary
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFileUpload} disabled={uploading} />
                </label>
                <div className="flex-1 flex gap-1.5">
                  <Input
                    value={imageUrlInput}
                    onChange={(e) => setImageUrlInput(e.target.value)}
                    placeholder="Or paste image URL..."
                    className="h-8 text-xs"
                  />
                  <Button type="button" size="sm" variant="outline" onClick={addImageUrl}>
                    Add
                  </Button>
                </div>
              </div>
              {form.images.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {form.images.map((url, idx) => (
                    <div key={idx} className="relative w-16 h-16 rounded-lg overflow-hidden border border-border">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({ ...p, images: p.images.filter((_, i) => i !== idx) }))
                        }
                        className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editing ? "Save Property" : "Create Property"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Property Details Modal */}
      <Dialog open={!!detailProperty} onOpenChange={(o) => !o && setDetailProperty(null)}>
        <DialogContent className="max-w-xl">
          {detailProperty && (
            <>
              <DialogHeader>
                <DialogTitle>{detailProperty.title}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-lg font-bold text-primary">
                    {formatCurrency(detailProperty.price)}
                  </span>
                  <div className="flex gap-1.5">
                    <Badge variant={detailProperty.status}>
                      {formatEnumLabel(detailProperty.status)}
                    </Badge>
                    <Badge variant="outline">{detailProperty.listingType}</Badge>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  {detailProperty.address}, {detailProperty.city}
                </p>
                <p className="text-sm text-foreground whitespace-pre-wrap">
                  {detailProperty.description}
                </p>
                <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-muted/40 text-xs">
                  <div><span className="text-muted-foreground">Bedrooms:</span> {detailProperty.bedrooms}</div>
                  <div><span className="text-muted-foreground">Bathrooms:</span> {detailProperty.bathrooms}</div>
                  <div><span className="text-muted-foreground">Area:</span> {Number(detailProperty.area)} sq.ft</div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Property</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this property listing?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteId) {
                  handleDelete(deleteId);
                  setDeleteId(null);
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
