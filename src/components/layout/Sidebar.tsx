"use client";
import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Settings,
  LogOut,
  Building2,
  ChevronLeft,
  ChevronRight,
  X,
  Menu,
  Home,
  CalendarClock,
  MapPin,
  Briefcase,
  BarChart3,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ROLE_LABELS, isAdminOrOps } from "@/lib/permissions/rbac";
import { SessionUser } from "@/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOrOpsOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/properties", label: "Properties", icon: Home },
  { href: "/followups", label: "Follow-Ups", icon: CalendarClock },
  { href: "/site-visits", label: "Site Visits", icon: MapPin },
  { href: "/brokers", label: "Brokers", icon: Briefcase, adminOrOpsOnly: true },
  { href: "/analytics", label: "Analytics", icon: BarChart3, adminOrOpsOnly: true },
  { href: "/settings", label: "Settings", icon: Settings },
];

interface SidebarContentProps {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  pathname: string;
  user: SessionUser | null;
  visibleItems: NavItem[];
  onMobileClose: () => void;
  onLogout: () => void;
}

function SidebarPanel({
  collapsed,
  setCollapsed,
  pathname,
  user,
  visibleItems,
  onMobileClose,
  onLogout,
}: SidebarContentProps) {
  return (
    <div
      className={cn(
        "flex flex-col h-full bg-sidebar-bg border-r border-sidebar-border transition-all duration-300",
        collapsed ? "w-16" : "w-60"
      )}
    >
      <div
        className={cn(
          "flex items-center gap-3 px-4 py-5 border-b border-sidebar-border",
          collapsed && "justify-center px-2"
        )}
      >
        <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-sm">
          <Building2 className="w-4 h-4 text-primary-foreground" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <p className="text-sm font-bold text-sidebar-text leading-tight">BrokerCRM</p>
            <p className="text-[10px] text-sidebar-muted uppercase tracking-wider">
              {user ? ROLE_LABELS[user.role] : "Workspace"}
            </p>
          </div>
        )}
      </div>

      <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
        {visibleItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              onClick={onMobileClose}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150",
                collapsed && "justify-center px-2",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-sidebar-text hover:bg-sidebar-accent hover:text-sidebar-text"
              )}
              title={collapsed ? label : undefined}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>

      <Separator className="bg-sidebar-border" />

      <div className={cn("p-3 space-y-2", collapsed && "flex flex-col items-center")}>
        {!collapsed && user && (
          <div className="flex items-center gap-2 px-2 py-2 rounded-lg">
            <Avatar className="h-7 w-7 flex-shrink-0">
              <AvatarFallback className="text-xs bg-primary/20 text-primary-foreground font-semibold">
                {getInitials(user.name)}
              </AvatarFallback>
            </Avatar>
            <div className="overflow-hidden min-w-0">
              <p className="text-xs font-semibold text-sidebar-text truncate">{user.name}</p>
              <p className="text-[10px] text-sidebar-muted truncate">
                {ROLE_LABELS[user.role]}
              </p>
            </div>
          </div>
        )}
        <button
          onClick={onLogout}
          className={cn(
            "flex items-center gap-2 w-full rounded-lg px-3 py-2 text-sm font-medium text-sidebar-muted hover:bg-red-500/10 hover:text-red-400 transition-colors",
            collapsed && "justify-center px-2"
          )}
          title={collapsed ? "Logout" : undefined}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>

      <button
        onClick={() => setCollapsed(!collapsed)}
        className="hidden md:flex items-center justify-center p-2 mx-2 mb-2 rounded-lg text-sidebar-muted hover:bg-sidebar-accent transition-colors text-xs gap-1"
      >
        {collapsed ? (
          <ChevronRight className="w-4 h-4" />
        ) : (
          <>
            <ChevronLeft className="w-4 h-4" />
            <span>Collapse</span>
          </>
        )}
      </button>
    </div>
  );
}

interface SidebarProps {
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({ mobileOpen, onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOrOpsOnly || (user && isAdminOrOps(user.role))
  );

  return (
    <>
      <aside className="hidden md:block h-screen sticky top-0 flex-shrink-0">
        <SidebarPanel
          collapsed={collapsed}
          setCollapsed={setCollapsed}
          pathname={pathname}
          user={user}
          visibleItems={visibleItems}
          onMobileClose={onMobileClose}
          onLogout={logout}
        />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={onMobileClose} />
          <aside className="absolute left-0 top-0 h-full shadow-2xl">
            <div className="relative h-full">
              <button
                onClick={onMobileClose}
                className="absolute right-3 top-3 z-10 p-1.5 rounded-lg bg-sidebar-accent text-sidebar-muted hover:text-sidebar-text"
              >
                <X className="w-4 h-4" />
              </button>
              <SidebarPanel
                collapsed={false}
                setCollapsed={setCollapsed}
                pathname={pathname}
                user={user}
                visibleItems={visibleItems}
                onMobileClose={onMobileClose}
                onLogout={logout}
              />
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="md:hidden p-2 rounded-lg hover:bg-accent transition-colors"
      aria-label="Open menu"
    >
      <Menu className="w-5 h-5" />
    </button>
  );
}
