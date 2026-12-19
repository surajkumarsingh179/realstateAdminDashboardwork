import { z } from "zod";

export const UserRoleEnum = z.enum(["SUPER_ADMIN", "OPERATIONS_MANAGER", "BROKER"]);
export const PropertyTypeEnum = z.enum([
  "APARTMENT",
  "VILLA",
  "PLOT",
  "COMMERCIAL",
  "PENTHOUSE",
  "TOWNHOUSE",
]);
export const ListingTypeEnum = z.enum(["SALE", "RENT"]);
export const PropertyStatusEnum = z.enum([
  "AVAILABLE",
  "RESERVED",
  "SOLD",
  "RENTED",
  "OFF_MARKET",
]);
export const LeadStatusEnum = z.enum([
  "NEW",
  "CONTACTED",
  "HOT",
  "WARM",
  "COLD",
  "CONVERTED",
  "LOST",
]);
export const LeadPriorityEnum = z.enum(["HIGH", "MEDIUM", "LOW"]);
export const FollowUpTypeEnum = z.enum(["CALL", "MEETING", "EMAIL", "WHATSAPP", "REMINDER"]);
export const FollowUpStatusEnum = z.enum(["PENDING", "COMPLETED", "CANCELLED", "MISSED"]);
export const SiteVisitStatusEnum = z.enum(["SCHEDULED", "COMPLETED", "CANCELLED", "NO_SHOW"]);
export const TransactionStatusEnum = z.enum(["PENDING", "COMPLETED", "CANCELLED"]);

// Auth Schemas
export const loginSchema = z.object({
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Valid email address is required").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  role: UserRoleEnum.optional().default("BROKER"),
  phone: z.string().trim().min(7, "Valid phone number is required").max(20).optional(),
  specialization: z.string().trim().max(100).optional(),
  experience: z.coerce.number().int().min(0).max(60).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .regex(/[A-Z]/, "Must contain an uppercase letter")
    .regex(/[a-z]/, "Must contain a lowercase letter")
    .regex(/[0-9]/, "Must contain a number"),
});

// Lead Schemas
export const createLeadSchema = z.object({
  name: z.string().trim().min(2, "Lead name is required").max(120),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().trim().min(7, "Valid phone number is required").max(25),
  city: z.string().trim().min(2, "City is required").max(80),
  budget: z.coerce.number().positive("Budget must be greater than 0"),
  propertyType: PropertyTypeEnum.default("APARTMENT"),
  status: LeadStatusEnum.default("NEW"),
  priority: LeadPriorityEnum.default("MEDIUM"),
  source: z.string().trim().max(80).optional().or(z.literal("")),
  assignedBrokerId: z.string().trim().optional().nullable(),
  followUpDate: z.string().optional().nullable(),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const updateLeadSchema = createLeadSchema.partial();

export const updateLeadStatusSchema = z.object({
  status: LeadStatusEnum,
});

export const assignLeadSchema = z.object({
  brokerId: z.string().trim().min(1, "Broker ID is required"),
});

// Broker Schemas
export const createBrokerSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phone: z.string().trim().min(7, "Phone is required").max(25),
  specialization: z.string().trim().min(2, "Specialization is required").max(120),
  experience: z.coerce.number().int().min(0).max(60).default(0),
  role: z.enum(["BROKER", "OPERATIONS_MANAGER"]).default("BROKER"),
});

export const updateBrokerSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(25).optional(),
  specialization: z.string().trim().min(2).max(120).optional(),
  experience: z.coerce.number().int().min(0).max(60).optional(),
  isActive: z.boolean().optional(),
});

// Property Schemas
export const createPropertySchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(160),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(5000),
  propertyType: PropertyTypeEnum,
  listingType: ListingTypeEnum.default("SALE"),
  price: z.coerce.number().positive("Price must be greater than 0"),
  city: z.string().trim().min(2, "City is required").max(80),
  address: z.string().trim().min(3, "Address is required").max(250),
  bedrooms: z.coerce.number().int().min(0).max(50).default(0),
  bathrooms: z.coerce.number().int().min(0).max(50).default(0),
  area: z.coerce.number().positive("Area must be greater than 0"),
  images: z.array(z.string().url("Each image must be a valid URL")).max(15).default([]),
  status: PropertyStatusEnum.default("AVAILABLE"),
});

export const updatePropertySchema = createPropertySchema.partial();

// FollowUp Schemas
export const createFollowUpSchema = z.object({
  leadId: z.string().trim().min(1, "Lead is required"),
  brokerId: z.string().trim().optional(),
  scheduledAt: z.string().min(1, "Scheduled date/time is required"),
  type: FollowUpTypeEnum.default("CALL"),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  status: FollowUpStatusEnum.default("PENDING"),
});

export const updateFollowUpSchema = z.object({
  scheduledAt: z.string().optional(),
  type: FollowUpTypeEnum.optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
  status: FollowUpStatusEnum.optional(),
});

// SiteVisit Schemas
export const createSiteVisitSchema = z.object({
  leadId: z.string().trim().min(1, "Lead is required"),
  propertyId: z.string().trim().min(1, "Property is required"),
  brokerId: z.string().trim().optional(),
  visitDate: z.string().min(1, "Visit date and time is required"),
  status: SiteVisitStatusEnum.default("SCHEDULED"),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const updateSiteVisitSchema = z.object({
  visitDate: z.string().optional(),
  status: SiteVisitStatusEnum.optional(),
  notes: z.string().trim().max(2000).optional().nullable(),
  propertyId: z.string().trim().optional(),
  brokerId: z.string().trim().optional(),
});

// Transaction Schemas
export const createTransactionSchema = z.object({
  leadId: z.string().trim().min(1, "Lead is required"),
  propertyId: z.string().trim().min(1, "Property is required"),
  brokerId: z.string().trim().optional(),
  amount: z.coerce.number().positive("Amount must be positive"),
  commission: z.coerce.number().min(0, "Commission cannot be negative"),
  status: TransactionStatusEnum.default("COMPLETED"),
  transactionDate: z.string().optional(),
});

// Settings Schemas
export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  phone: z.string().trim().max(25).optional().or(z.literal("")),
});

export const updateFirmSettingsSchema = z.object({
  firmName: z.string().trim().min(2, "Firm name is required").max(150),
  email: z.string().trim().email("Valid firm email is required"),
  phone: z.string().trim().min(7, "Valid firm phone is required").max(25),
  address: z.string().trim().min(3, "Address is required").max(300),
  city: z.string().trim().min(2, "City is required").max(80),
  reraNumber: z.string().trim().min(2, "RERA number is required").max(80),
  website: z.string().trim().url("Must be a valid URL").optional().or(z.literal("")),
});
