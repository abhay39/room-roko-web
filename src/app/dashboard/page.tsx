"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  Building2,
  CheckCircle2,
  IndianRupee,
  Plus,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { PropertyCard } from "@/components/property-card";
import { PropertyForm } from "@/components/property-form";
import { useToast } from "@/components/toast-provider";
import {
  Button,
  Card,
  EmptyState,
  Modal,
  Skeleton,
} from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { paiseToInr } from "@/lib/format";
import type { ManagedProperty, PropertyBasePayload } from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading, canManageProperties } = useAuth();
  const toast = useToast();

  const [properties, setProperties] = useState<ManagedProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const loadProperties = useCallback(async () => {
    if (!canManageProperties) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.listMyProperties();
      setProperties(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load your properties."
      );
    } finally {
      setLoading(false);
    }
  }, [canManageProperties]);

  useEffect(() => {
    if (authLoading) return;
    const id = window.setTimeout(() => {
      if (canManageProperties) {
        void loadProperties();
      } else {
        setLoading(false);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [authLoading, canManageProperties, loadProperties]);

  const handleCreate = async (payload: PropertyBasePayload) => {
    const created = await api.createProperty(payload);
    setCreateOpen(false);
    toast.success("Property created", `${created.name} is ready for setup.`);
    router.push(`/dashboard/properties/${created.id}`);
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-9 w-56" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="p-8">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Building2 className="h-5 w-5" />
          </div>
          <h1 className="text-base font-semibold text-zinc-900">
            Sign in to access your dashboard
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Manage properties, floors, rooms, beds, and staff permissions.
          </p>
          <div className="mt-5">
            <Link href="/auth?mode=login&next=/dashboard">
              <Button className="w-full">Sign in</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (!canManageProperties) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="p-8">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="text-base font-semibold text-zinc-900">
            Owner or staff account required
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">
            Your account role is <strong className="uppercase">{user.role}</strong>.
            Update your role to Owner in your profile to create and manage
            properties.
          </p>
          <div className="mt-5 flex gap-2">
            <Link href="/profile" className="flex-1">
              <Button className="w-full">Open Profile</Button>
            </Link>
            <Link href="/" className="flex-1">
              <Button variant="secondary" className="w-full">
                Browse PGs
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const liveCount = properties.filter((p) => p.status === "live").length;
  const totalAvailableBeds = properties.reduce(
    (sum, p) => sum + (p.available_beds_count || 0),
    0
  );
  const lowestRent =
    properties.length > 0
      ? Math.min(
          ...properties
            .map((p) => p.min_rent_paisa)
            .filter((v) => Number.isFinite(v) && v > 0)
        )
      : 0;

  const isCaretaker = user.role === "caretaker";

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            {isCaretaker ? "Caretaker Workspace" : "Owner Workspace"}
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight text-zinc-950">
            {isCaretaker ? "Assigned properties" : "Your properties"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {isCaretaker
              ? "Open any assigned property to manage the rooms, beds, and tasks you have access to."
              : "Select any property to configure floors, rooms, individual beds, and staff permissions."}
          </p>
        </div>

        {(user.role === "owner" || user.role === "admin") && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Add property
          </Button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>{isCaretaker ? "Assigned stays" : "Total properties"}</span>
            <Building2 className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-semibold text-zinc-950">
            {loading ? "—" : properties.length}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Live listings</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-semibold text-zinc-950">
            {loading ? "—" : liveCount}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Available beds</span>
            <BedDouble className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-semibold text-zinc-950">
            {loading ? "—" : totalAvailableBeds}
          </p>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Lowest rent</span>
            <IndianRupee className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-semibold text-zinc-950">
            {loading || !Number.isFinite(lowestRent) || lowestRent <= 0
              ? "—"
              : paiseToInr(lowestRent)}
          </p>
        </Card>
      </div>

      {/* List */}
      {error ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5 text-rose-500" />}
          title="Could not load properties"
          description={error}
          action={
            <Button variant="secondary" onClick={loadProperties}>
              Retry
            </Button>
          }
        />
      ) : loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-52" />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title={isCaretaker ? "No assigned properties yet" : "No properties yet"}
          description={
            isCaretaker
              ? "Ask a property owner to add your User ID (from your Profile page) as a caretaker on their property."
              : "Create your first PG, hostel, or co-living property to start adding floors, rooms, and beds."
          }
          action={
            (user.role === "owner" || user.role === "admin") ? (
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                Add your first property
              </Button>
            ) : (
              <Link href="/profile">
                <Button variant="secondary">Copy my User ID</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((property) => (
            <PropertyCard
              key={property.id}
              property={property}
              href={`/dashboard/properties/${property.id}`}
              showStatus
              roleLabel={property.my_staff_role}
              permissions={property.my_permissions}
            />
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add a new property"
        description="Configure basic details, location, billing policy, and amenities."
        size="xl"
      >
        <PropertyForm
          mode="create"
          onSubmitCreate={handleCreate}
          onCancel={() => setCreateOpen(false)}
        />
      </Modal>
    </div>
  );
}
