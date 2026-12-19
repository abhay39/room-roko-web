"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  ExternalLink,
  Layers,
  MapPin,
  Settings,
  Trash2,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { InventoryTab } from "@/components/inventory-tab";
import { PropertyForm } from "@/components/property-form";
import { StaffTab } from "@/components/staff-tab";
import { useToast } from "@/components/toast-provider";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Skeleton,
} from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import {
  cn,
  genderLabel,
  propertyStatusMeta,
  propertyTypeLabel,
} from "@/lib/format";
import type { Property, SingleProperty, UpdatePropertyPayload } from "@/lib/types";

type TabKey = "inventory" | "staff" | "settings";

export default function PropertyWorkspacePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading, canManageProperties } = useAuth();
  const toast = useToast();

  const [property, setProperty] = useState<SingleProperty | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("inventory");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const propertyId = params?.id;

  const loadProperty = useCallback(async () => {
    if (!propertyId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPropertyDetails(propertyId);
      setProperty(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load property."
      );
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadProperty();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadProperty]);

  const handleUpdate = async (payload: UpdatePropertyPayload) => {
    const updated = await api.updateProperty(payload);
    setProperty((prev) =>
      prev
        ? {
            ...prev,
            ...updated,
          }
        : prev
    );
    toast.success("Property updated");
  };

  const handleDelete = async () => {
    if (!property) return;
    setDeleting(true);
    try {
      await api.deleteProperty(property.id);
      toast.success("Property deleted");
      router.push("/dashboard");
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (!user || !canManageProperties) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="p-8">
          <h1 className="text-base font-semibold text-zinc-900">
            Access restricted
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Sign in with an owner, caretaker, or admin account to manage this
            property.
          </p>
          <div className="mt-5">
            <Link href={`/auth?mode=login&next=/dashboard/properties/${params.id}`}>
              <Button className="w-full">Sign in</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="Property not found"
          description={error || "We couldn't find this property."}
          action={
            <Link href="/dashboard">
              <Button variant="secondary">Back to Dashboard</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const statusMeta = propertyStatusMeta(property.status);
  const canEditProperty = user.role === "owner" || user.role === "admin";
  const propertyForForm: Property = {
    ...property,
    owner_user_id: user.id,
  };

  const tabs: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    {
      key: "inventory",
      label: "Floors, Rooms & Beds",
      icon: <Layers className="h-4 w-4" />,
    },
    {
      key: "staff",
      label: "Staff & Permissions",
      icon: <Users className="h-4 w-4" />,
    },
    ...(canEditProperty
      ? [
          {
            key: "settings" as TabKey,
            label: "Property Settings",
            icon: <Settings className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          All properties
        </Link>

        <Link href={`/properties/${property.slug || property.id}`}>
          <Button variant="secondary" size="sm">
            <ExternalLink className="h-3.5 w-3.5" />
            View public listing
          </Button>
        </Link>
      </div>

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Badge className="bg-teal-50 text-teal-800 ring-teal-200">
              {propertyTypeLabel(property.property_type)}
            </Badge>
            <Badge className="bg-zinc-100 text-zinc-700 ring-zinc-200">
              {genderLabel(property.gender_type)}
            </Badge>
            <Badge className={statusMeta.className}>{statusMeta.label}</Badge>
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-950">
            {property.name}
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-500">
            <MapPin className="h-4 w-4 text-zinc-400" />
            {property.locality}, {property.city}, {property.state}
          </p>
        </div>

        <code className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-mono text-[11px] text-zinc-500">
          {property.id}
        </code>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-zinc-200">
        {tabs.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "border-teal-700 text-teal-800"
                  : "border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-900"
              )}
            >
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div>
        {tab === "inventory" && <InventoryTab propertyId={property.id} />}
        {tab === "staff" && <StaffTab propertyId={property.id} />}
        {tab === "settings" && canEditProperty && (
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="mb-5 text-sm font-semibold text-zinc-900">
                Edit property details & billing
              </h2>
              <PropertyForm
                mode="edit"
                initial={propertyForForm}
                onSubmitUpdate={handleUpdate}
              />
            </Card>

            <Card className="border-rose-200/80 p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-sm font-semibold text-rose-900">
                    Delete property
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-600">
                    Permanently deletes this property along with its floors,
                    rooms, beds, and staff assignments.
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete property
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title={`Delete ${property.name}?`}
        description="This action permanently deletes the property and cannot be undone."
        confirmLabel="Yes, delete"
        loading={deleting}
      />
    </div>
  );
}
