export type UserRole = "SUPER_ADMIN" | "OPERATIONS_MANAGER" | "BROKER";

export type LeadStatus =
  | "NEW"
  | "CONTACTED"
  | "HOT"
  | "WARM"
  | "COLD"
  | "CONVERTED"
  | "LOST";

export type LeadPriority = "HIGH" | "MEDIUM" | "LOW";

export type PropertyType =
  | "APARTMENT"
  | "VILLA"
  | "PLOT"
  | "COMMERCIAL"
  | "PENTHOUSE"
  | "TOWNHOUSE";

export type ListingType = "SALE" | "RENT";

export type PropertyStatus =
  | "AVAILABLE"
  | "RESERVED"
  | "SOLD"
  | "RENTED"
  | "OFF_MARKET";

export type FollowUpType = "CALL" | "MEETING" | "EMAIL" | "WHATSAPP" | "REMINDER";
export type FollowUpStatus = "PENDING" | "COMPLETED" | "CANCELLED" | "MISSED";
export type SiteVisitStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
export type TransactionStatus = "PENDING" | "COMPLETED" | "CANCELLED";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  brokerId?: string | null;
}

export interface BrokerSummary {
  id: string;
  userId: string;
  phone: string;
  specialization: string;
  experience: number;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    isActive: boolean;
    createdAt?: string;
  };
  counts?: {
    leads: number;
    followUps: number;
    siteVisits: number;
    transactions: number;
  };
  metrics?: {
    totalLeads: number;
    convertedLeads: number;
    conversionRate: number;
    totalRevenue: number;
    totalCommission: number;
  };
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  budget: number | string;
  city: string;
  propertyType: PropertyType;
  priority: LeadPriority;
  status: LeadStatus;
  followUpDate?: string | null;
  source?: string | null;
  notes?: string | null;
  assignedBrokerId?: string | null;
  assignedBroker?: {
    id: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
  } | null;
  createdAt: string;
  updatedAt?: string;
}

export interface Property {
  id: string;
  title: string;
  description: string;
  propertyType: PropertyType;
  listingType: ListingType;
  price: number | string;
  city: string;
  address: string;
  bedrooms: number;
  bathrooms: number;
  area: number | string;
  images: string[];
  status: PropertyStatus;
  createdAt: string;
  updatedAt?: string;
  _count?: {
    siteVisits: number;
    transactions: number;
  };
}

export interface FollowUp {
  id: string;
  leadId: string;
  brokerId: string;
  scheduledAt: string;
  type: FollowUpType;
  notes?: string | null;
  status: FollowUpStatus;
  completedAt?: string | null;
  createdAt: string;
  lead: {
    id: string;
    name: string;
    phone: string;
    city?: string;
    status?: LeadStatus;
  };
  broker: {
    id: string;
    user: {
      id: string;
      name: string;
      email: string;
    };
  };
}

export interface SiteVisit {
  id: string;
  leadId: string;
  propertyId: string;
  brokerId: string;
  visitDate: string;
  status: SiteVisitStatus;
  notes?: string | null;
  createdAt: string;
  lead: {
    id: string;
    name: string;
    phone: string;
  };
  property: {
    id: string;
    title: string;
    city: string;
    address?: string;
  };
  broker: {
    id: string;
    user: {
      id: string;
      name: string;
      email?: string;
    };
  };
}

export interface ActivityLog {
  id: string;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email?: string;
    role: UserRole;
  } | null;
}

export interface FirmSettings {
  id?: string;
  firmName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  reraNumber: string;
  website?: string | null;
}

export interface WeeklyTrendData {
  day: string;
  date?: string;
  leads: number;
  converted: number;
}

export interface MonthlyTrendData {
  month: string;
  leads: number;
  converted: number;
}

export interface StatusDistribution {
  status: string;
  name: string;
  value: number;
  color: string;
}
