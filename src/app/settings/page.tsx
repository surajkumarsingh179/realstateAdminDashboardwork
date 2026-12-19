"use client";
import React, { useEffect, useState } from "react";
import { Header } from "@/components/layout/Header";
import { useMobileMenuOpen } from "@/components/layout/AppShell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Building2, User, Lock, Loader2, Plug } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABELS, canManageFirmSettings } from "@/lib/permissions/rbac";

export default function SettingsPage() {
  const onMobileMenuOpen = useMobileMenuOpen();
  const { user, refreshSession } = useAuth();
  const { toast } = useToast();
  const isSuperAdmin = user ? canManageFirmSettings(user.role) : false;

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingFirm, setSavingFirm] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [profile, setProfile] = useState({ name: "", email: "", role: "", phone: "" });
  const [firm, setFirm] = useState({
    firmName: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    reraNumber: "",
    website: "",
  });
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "" });
  const [integrations, setIntegrations] = useState({
    cloudinaryConfigured: false,
    n8nConfigured: false,
  });

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (res?.success) {
          const p = res.data.profile;
          if (p) {
            setProfile({
              name: p.name || "",
              email: p.email || "",
              role: p.role || "",
              phone: p.phone || "",
            });
          }
          const f = res.data.firmSettings;
          if (f) {
            setFirm({
              firmName: f.firmName || "",
              email: f.email || "",
              phone: f.phone || "",
              address: f.address || "",
              city: f.city || "",
              reraNumber: f.reraNumber || "",
              website: f.website || "",
            });
          }
          if (res.data.integrations) setIntegrations(res.data.integrations);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: "profile",
          data: { name: profile.name, phone: profile.phone },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast({ title: "Update failed", description: json.error, variant: "error" });
        return;
      }
      await refreshSession({ name: profile.name });
      toast({ title: "Profile updated", variant: "success" });
    } finally {
      setSavingProfile(false);
    }
  };

  const saveFirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFirm(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: "firm", data: firm }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast({ title: "Update failed", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Firm settings saved", variant: "success" });
    } finally {
      setSavingFirm(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(passwords),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        toast({ title: "Password update failed", description: json.error, variant: "error" });
        return;
      }
      toast({ title: "Password updated successfully", variant: "success" });
      setPasswords({ currentPassword: "", newPassword: "" });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="flex flex-col min-h-full">
      <Header
        title="Settings"
        subtitle="Manage your profile, brokerage settings, and security"
        onMobileMenuOpen={onMobileMenuOpen}
      />

      <div className="flex-1 p-4 md:p-6 max-w-3xl space-y-5">
        {loading ? (
          <div className="h-64 rounded-xl border border-border bg-card animate-pulse" />
        ) : (
          <>
            {/* Profile */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-indigo-50 flex items-center justify-center">
                    <User className="w-3.5 h-3.5 text-indigo-600" />
                  </div>
                  <div>
                    <CardTitle className="text-sm">Profile Information</CardTitle>
                    <CardDescription className="text-xs">Update your personal details</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={saveProfile} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Full Name</Label>
                      <Input
                        value={profile.name}
                        onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                        className="h-8 text-sm"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Email</Label>
                      <Input value={profile.email} disabled className="h-8 text-sm" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Role</Label>
                      <Input
                        value={
                          profile.role && profile.role in ROLE_LABELS
                            ? ROLE_LABELS[profile.role as keyof typeof ROLE_LABELS]
                            : profile.role
                        }
                        disabled
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Phone</Label>
                      <Input
                        value={profile.phone}
                        onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        className="h-8 text-sm"
                      />
                    </div>
                  </div>
                  <Button size="sm" type="submit" disabled={savingProfile}>
                    {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Save Profile
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Firm Info */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center">
                      <Building2 className="w-3.5 h-3.5 text-blue-600" />
                    </div>
                    <div>
                      <CardTitle className="text-sm">Firm Information</CardTitle>
                      <CardDescription className="text-xs">
                        {isSuperAdmin
                          ? "Manage brokerage compliance & office details"
                          : "View brokerage details (Super Admin only to edit)"}
                      </CardDescription>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={saveFirm} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Firm Name</Label>
                      <Input
                        disabled={!isSuperAdmin}
                        value={firm.firmName}
                        onChange={(e) => setFirm({ ...firm, firmName: e.target.value })}
                        className="h-8 text-sm"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Firm Email</Label>
                      <Input
                        disabled={!isSuperAdmin}
                        type="email"
                        value={firm.email}
                        onChange={(e) => setFirm({ ...firm, email: e.target.value })}
                        className="h-8 text-sm"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Phone</Label>
                      <Input
                        disabled={!isSuperAdmin}
                        value={firm.phone}
                        onChange={(e) => setFirm({ ...firm, phone: e.target.value })}
                        className="h-8 text-sm"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">RERA Number</Label>
                      <Input
                        disabled={!isSuperAdmin}
                        value={firm.reraNumber}
                        onChange={(e) => setFirm({ ...firm, reraNumber: e.target.value })}
                        className="h-8 text-sm"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">City</Label>
                      <Input
                        disabled={!isSuperAdmin}
                        value={firm.city}
                        onChange={(e) => setFirm({ ...firm, city: e.target.value })}
                        className="h-8 text-sm"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Website</Label>
                      <Input
                        disabled={!isSuperAdmin}
                        value={firm.website}
                        onChange={(e) => setFirm({ ...firm, website: e.target.value })}
                        placeholder="https://brokerfirm.com"
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs">Office Address</Label>
                      <Input
                        disabled={!isSuperAdmin}
                        value={firm.address}
                        onChange={(e) => setFirm({ ...firm, address: e.target.value })}
                        className="h-8 text-sm"
                        required
                      />
                    </div>
                  </div>
                  {isSuperAdmin && (
                    <Button size="sm" type="submit" disabled={savingFirm}>
                      {savingFirm && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Save Firm Info
                    </Button>
                  )}
                </form>
              </CardContent>
            </Card>

            {/* Security */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-50 flex items-center justify-center">
                    <Lock className="w-3.5 h-3.5 text-amber-600" />
                  </div>
                  <div>
                    <CardTitle className="text-sm">Security</CardTitle>
                    <CardDescription className="text-xs">
                      Update your password (Argon2id protected)
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={changePassword} className="space-y-4">
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Current Password</Label>
                      <Input
                        type="password"
                        required
                        value={passwords.currentPassword}
                        onChange={(e) =>
                          setPasswords({ ...passwords, currentPassword: e.target.value })
                        }
                        placeholder="••••••••"
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">New Password</Label>
                      <Input
                        type="password"
                        required
                        value={passwords.newPassword}
                        onChange={(e) =>
                          setPasswords({ ...passwords, newPassword: e.target.value })
                        }
                        placeholder="Min 8 chars, upper, lower & number"
                        className="h-8 text-sm"
                      />
                    </div>
                  </div>
                  <Button size="sm" variant="outline" type="submit" disabled={savingPassword}>
                    {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Change Password
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Integrations status */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center">
                    <Plug className="w-3.5 h-3.5 text-emerald-600" />
                  </div>
                  <div>
                    <CardTitle className="text-sm">External Integrations Status</CardTitle>
                    <CardDescription className="text-xs">
                      Configured via server-side environment variables
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                  <span className="font-medium">Cloudinary Media Storage</span>
                  <Badge variant={integrations.cloudinaryConfigured ? "AVAILABLE" : "PENDING"}>
                    {integrations.cloudinaryConfigured ? "Configured" : "Credentials Needed"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                  <span className="font-medium">n8n Automation Webhooks</span>
                  <Badge variant={integrations.n8nConfigured ? "AVAILABLE" : "PENDING"}>
                    {integrations.n8nConfigured ? "Configured" : "Webhook URL Needed"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
