"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Loader2, Lock, Mail, Phone, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerSchema } from "@/lib/validations/schemas";
import { useToast } from "@/components/ui/toast";
import { z } from "zod";

type RegisterValues = z.input<typeof registerSchema>;

export default function RegisterPage() {
  const [serverError, setServerError] = useState("");
  const router = useRouter();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      phone: "",
      specialization: "Residential Sales",
      experience: 1,
      role: "BROKER",
    },
  });

  const onSubmit = async (values: RegisterValues) => {
    setServerError("");
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, role: "BROKER" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setServerError(data.error || "Registration failed.");
        return;
      }
      toast({
        title: "Account created",
        description: "You can now sign in with your credentials.",
        variant: "success",
      });
      router.push("/login");
    } catch {
      setServerError("Network error occurred. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex">
      <div className="hidden lg:flex flex-col w-[45%] bg-[hsl(222,25%,10%)] p-12 relative overflow-hidden">
        <div className="relative z-10 flex items-center gap-3 mb-auto">
          <div className="w-9 h-9 rounded-xl bg-indigo-500 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-sm">BrokerCRM</p>
            <p className="text-slate-400 text-[10px] uppercase tracking-widest">Broker Onboarding</p>
          </div>
        </div>
        <div className="relative z-10 my-auto">
          <h2 className="text-white text-3xl font-light leading-tight mb-3">
            Join your brokerage team
          </h2>
          <p className="text-slate-400 text-sm leading-relaxed max-w-sm">
            Register your broker profile to access your assigned pipeline, schedule site visits, and manage client follow-ups.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground mb-1">Create broker account</h1>
            <p className="text-sm text-muted-foreground">Fill in your details to get started</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name">Full Name</Label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input id="name" placeholder="Priya Sharma" className="pl-9" {...register("name")} />
              </div>
              {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input id="email" type="email" placeholder="priya@firm.com" className="pl-9" {...register("email")} />
                </div>
                {errors.email && <p className="text-xs text-red-500">{errors.email.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input id="phone" placeholder="+91 98765 43210" className="pl-9" {...register("phone")} />
                </div>
                {errors.phone && <p className="text-xs text-red-500">{errors.phone.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="specialization">Specialization</Label>
                <Input id="specialization" placeholder="Luxury Apartments" {...register("specialization")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="experience">Experience (Years)</Label>
                <Input id="experience" type="number" min={0} {...register("experience")} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="Min 8 chars, upper, lower & number"
                  className="pl-9"
                  {...register("password")}
                />
              </div>
              {errors.password && <p className="text-xs text-red-500">{errors.password.message}</p>}
            </div>

            {serverError && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-600">
                {serverError}
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
              {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Creating account...</> : "Register"}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-primary font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
