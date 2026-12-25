"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Home,
  Layers,
  Lock,
  MapPin,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { BedLocksTab } from "@/components/bed-locks-tab";
import { InventoryTab } from "@/components/inventory-tab";
import { InvoicesTab } from "@/components/invoices-tab";
import { PropertyForm } from "@/components/property-form";
import { StaffTab } from "@/components/staff-tab";
import { TenanciesTab } from "@/components/tenancies-tab";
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
  permissionLabel,
  propertyStatusMeta,
  propertyTypeLabel,
} from "@/lib/format";
import type {
  ManagedProperty,
  Property,
  SingleProperty,
  UpdatePropertyPayload,
} from "@/lib/types";

type TabKey =
  | "inventory"
  | "locks"
  | "tenancies"
  | "billing"
  | "staff"
  | "settings";

export default function PropertyWorkspacePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading, canManageProperties } = useAuth();
  const toast = useToast();

  const [property, setProperty] = useState<SingleProperty | null>(null);
  const [accessInfo, setAccessInfo] = useState<{
    role: string;
    permissions: string[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("inventory");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const propertyId = params?.id;

  const loadProperty = useCallback(async () => {
    if (!propertyId) return;
    setLoading(true);
    setError(null);
    try {
      const [data, myList] = await Promise.all([
        api.getPropertyDetails(propertyId),
        api.listMyProperties().catch(() => [] as ManagedProperty[]),
      ]);
      setProperty(data);
      const matched = myList.find((p) => p.id === data.id);
      if (matched) {
        setAccessInfo({
          role: matched.my_staff_role || "caretaker",
          permissions: matched.my_permissions || [],
        });
      } else {
        setAccessInfo(null);
      }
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

  const fallbackAssignment = user.staff_assignments?.find(
    (a) => a.property_id === property.id && a.is_active
  );
  const effectiveRole =
    user.role === "admin"
      ? "admin"
      : accessInfo?.role ||
        fallbackAssignment?.staff_role?.toLowerCase() ||
        (user.email && property.owner?.email === user.email
          ? "owner"
          : user.role);
  const effectivePermissions =
    effectiveRole === "admin" || effectiveRole === "owner"
      ? ["*"]
      : accessInfo?.permissions || fallbackAssignment?.permissions || [];

  const isOwnerOrAdmin =
    effectiveRole === "admin" || effectiveRole === "owner";
  const hasAssignedAccess =
    isOwnerOrAdmin || Boolean(accessInfo) || Boolean(fallbackAssignment);

  if (!hasAssignedAccess) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="p-8">
          <h1 className="text-base font-semibold text-zinc-900">
            Not assigned to this property
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-zinc-500">
            You don&apos;t have active caretaker access for{" "}
            <strong>{property.name}</strong>. Contact the owner to be added.
          </p>
          <div className="mt-5">
            <Link href="/dashboard">
              <Button variant="secondary" className="w-full">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const canEditProperty = isOwnerOrAdmin;
  const canSetupRoomsBeds =
    isOwnerOrAdmin || effectivePermissions.includes("room_bed_setup");
  const canUpdateBedStatus =
    isOwnerOrAdmin || effectivePermissions.includes("bed_status_update");
  const canAddTenant =
    isOwnerOrAdmin || effectivePermissions.includes("tenant_add");
  const canCheckIn =
    isOwnerOrAdmin ||
    effectivePermissions.includes("checkin_confirm") ||
    effectivePermissions.includes("tenant_add");
  const canApproveLock =
    isOwnerOrAdmin ||
    effectivePermissions.includes("offline_payment_record") ||
    effectivePermissions.includes("checkin_confirm");
  const canMarkVacate =
    isOwnerOrAdmin || effectivePermissions.includes("vacate_mark");
  const canRecordOfflinePayment =
    isOwnerOrAdmin || effectivePermissions.includes("offline_payment_record");
  const canRecordMeterReading =
    isOwnerOrAdmin || effectivePermissions.includes("meter_reading");
  const canViewBillingTab =
    isOwnerOrAdmin || canRecordOfflinePayment || canRecordMeterReading;
  const statusMeta = propertyStatusMeta(property.status);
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
      key: "locks",
      label: "Bed Locks",
      icon: <Lock className="h-4 w-4" />,
    },
    {
      key: "tenancies",
      label: "Tenancies",
      icon: <Home className="h-4 w-4" />,
    },
    ...(canViewBillingTab
      ? [
          {
            key: "billing" as TabKey,
            label: "Billing & Invoices",
            icon: <FileText className="h-4 w-4" />,
          },
        ]
      : []),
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

        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(property.id);
            setCopiedId(true);
            toast.success("Property ID copied");
            window.setTimeout(() => setCopiedId(false), 1800);
          }}
          title={property.id}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 font-mono text-[11px] text-zinc-500 shadow-xs transition-colors hover:border-zinc-300 hover:text-zinc-900"
        >
          <span>ID: {property.id.slice(0, 8)}…</span>
          {copiedId ? (
            <Check className="h-3 w-3 text-emerald-600" />
          ) : (
            <Copy className="h-3 w-3 text-zinc-400" />
          )}
        </button>
      </div>

      {/* Caretaker Access Strip */}
      {!isOwnerOrAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/60 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-900">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            Caretaker access on this property:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {effectivePermissions.length > 0 ? (
              effectivePermissions.map((perm) => (
                <span
                  key={perm}
                  className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-indigo-800 ring-1 ring-indigo-200/80"
                >
                  {permissionLabel(perm)}
                </span>
              ))
            ) : (
              <span className="text-xs text-indigo-700">View only</span>
            )}
          </div>
        </div>
      )}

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
        {tab === "inventory" && (
          <InventoryTab
            propertyId={property.id}
            canSetupRoomsBeds={canSetupRoomsBeds}
            canUpdateBedStatus={canUpdateBedStatus}
            canDeleteBed={isOwnerOrAdmin}
          />
        )}
        {tab === "locks" && (
          <BedLocksTab
            propertyId={property.id}
            isOwnerOrAdmin={isOwnerOrAdmin}
            canApprove={canApproveLock}
            canCheckIn={canCheckIn}
            onChanged={() => {
              void loadProperty();
            }}
          />
        )}
        {tab === "tenancies" && (
          <TenanciesTab
            propertyId={property.id}
            floors={property.floors ?? []}
            isOwnerOrAdmin={isOwnerOrAdmin}
            canAddTenant={canAddTenant}
            canMarkVacate={canMarkVacate}
          />
        )}
        {tab === "billing" && canViewBillingTab && (
          <InvoicesTab
            propertyId={property.id}
            floors={property.floors ?? []}
            isOwnerOrAdmin={isOwnerOrAdmin}
            canRecordOfflinePayment={canRecordOfflinePayment}
            canRecordMeterReading={canRecordMeterReading}
          />
        )}
        {tab === "staff" && <StaffTab propertyId={property.id} />}
        {tab === "settings" && canEditProperty && (
          <div className="space-y-6">
            <PropertyForm
              mode="edit"
              initial={propertyForForm}
              onSubmitUpdate={handleUpdate}
            />

            <Card className="border-rose-200/80 bg-rose-50/30 p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-sm font-semibold text-rose-900">
                    Danger zone · Delete property
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-600">
                    Permanently deletes this property along with its floors,
                    rooms, beds, and staff assignments.
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="sm"
                  className="shrink-0"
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
