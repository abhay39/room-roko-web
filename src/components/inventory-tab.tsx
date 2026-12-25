"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  BedDouble,
  Calendar,
  DoorOpen,
  Layers,
  Lock,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Snowflake,
  Bath,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "./auth-provider";
import { useToast } from "./toast-provider";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Skeleton,
  ToggleSwitch,
} from "./ui";
import { api, ApiError } from "@/lib/api";
import {
  bedStatusMeta,
  cn,
  formatDateTime,
  paiseToInr,
  paiseToRupeesInput,
  rupeesToPaise,
  sharingLabel,
} from "@/lib/format";
import {
  BED_STATUSES,
  type Bed,
  type BedLockDetail,
  type BedStatus,
  type PropertyFloor,
  type PropertyRoom,
  type SharingType,
  type Tenancy,
} from "@/lib/types";

export function InventoryTab({
  propertyId,
  canSetupRoomsBeds = true,
  canUpdateBedStatus = true,
  canDeleteBed: canDeleteBedProp,
}: {
  propertyId: string;
  canSetupRoomsBeds?: boolean;
  canUpdateBedStatus?: boolean;
  canDeleteBed?: boolean;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const canDeleteBed =
    canDeleteBedProp ?? (user?.role === "owner" || user?.role === "admin");
  const canOpenEditBed = canSetupRoomsBeds || canUpdateBedStatus;

  // Floors
  const [floors, setFloors] = useState<PropertyFloor[]>([]);
  const [floorsLoading, setFloorsLoading] = useState(true);
  const [selectedFloorId, setSelectedFloorId] = useState<string | null>(null);
  const [addFloorsOpen, setAddFloorsOpen] = useState(false);
  const [floorMode, setFloorMode] = useState<"bulk" | "single">("bulk");
  const [floorInput, setFloorInput] = useState("3");
  const [savingFloor, setSavingFloor] = useState(false);
  const [floorToDelete, setFloorToDelete] = useState<PropertyFloor | null>(null);
  const [deletingFloor, setDeletingFloor] = useState(false);

  // Rooms
  const [rooms, setRooms] = useState<PropertyRoom[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<PropertyRoom | null>(null);
  const [roomNumber, setRoomNumber] = useState("101");
  const [sharingType, setSharingType] = useState<SharingType>("double_sharing");
  const [isAc, setIsAc] = useState(false);
  const [hasAttachedBath, setHasAttachedBath] = useState(true);
  const [baseRentRupees, setBaseRentRupees] = useState("8500");
  const [depositRupees, setDepositRupees] = useState("16000");
  const [savingRoom, setSavingRoom] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<PropertyRoom | null>(null);
  const [deletingRoom, setDeletingRoom] = useState(false);

  // Beds
  const [beds, setBeds] = useState<Bed[]>([]);
  const [bedsLoading, setBedsLoading] = useState(false);
  const [bedStatusFilter, setBedStatusFilter] = useState<BedStatus | "ALL">("ALL");
  const [createBedOpen, setCreateBedOpen] = useState(false);
  const [newBedCode, setNewBedCode] = useState("A");
  const [newBedRent, setNewBedRent] = useState("");
  const [newBedAvailableFrom, setNewBedAvailableFrom] = useState("");
  const [savingBed, setSavingBed] = useState(false);

  // Edit Bed
  const [editingBed, setEditingBed] = useState<Bed | null>(null);
  const [editBedCode, setEditBedCode] = useState("");
  const [editBedStatus, setEditBedStatus] = useState<BedStatus>("AVAILABLE");
  const [editBedRent, setEditBedRent] = useState("");
  const [editBedAvailableFrom, setEditBedAvailableFrom] = useState("");
  const [editBedLockId, setEditBedLockId] = useState("");
  const [editBedTenancyId, setEditBedTenancyId] = useState("");
  const [linkedTenancy, setLinkedTenancy] = useState<Tenancy | null>(null);
  const [linkedLock, setLinkedLock] = useState<BedLockDetail | null>(null);
  const [editBedError, setEditBedError] = useState<string | null>(null);
  const [updatingBed, setUpdatingBed] = useState(false);

  // Delete Bed
  const [bedToDelete, setBedToDelete] = useState<Bed | null>(null);
  const [deletingBed, setDeletingBed] = useState(false);

  const selectedFloor = floors.find((f) => f.id === selectedFloorId) || null;
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || null;

  const loadFloors = useCallback(
    async (keepSelection = true) => {
      setFloorsLoading(true);
      try {
        const list = await api.getFloors(propertyId);
        const sorted = [...list].sort((a, b) => a.floor_number - b.floor_number);
        setFloors(sorted);
        setSelectedFloorId((prev) => {
          if (keepSelection && prev && sorted.some((f) => f.id === prev)) {
            return prev;
          }
          return sorted[0]?.id ?? null;
        });
      } catch (err) {
        toast.error(
          "Could not load floors",
          err instanceof ApiError ? err.message : undefined
        );
      } finally {
        setFloorsLoading(false);
      }
    },
    [propertyId, toast]
  );

  const loadRooms = useCallback(
    async (floorId: string, keepSelection = true) => {
      setRoomsLoading(true);
      try {
        const list = await api.getRooms(propertyId, floorId);
        setRooms(list);
        setSelectedRoomId((prev) => {
          if (keepSelection && prev && list.some((r) => r.id === prev)) {
            return prev;
          }
          return list[0]?.id ?? null;
        });
      } catch (err) {
        toast.error(
          "Could not load rooms",
          err instanceof ApiError ? err.message : undefined
        );
        setRooms([]);
        setSelectedRoomId(null);
      } finally {
        setRoomsLoading(false);
      }
    },
    [propertyId, toast]
  );

  const loadBeds = useCallback(
    async (roomId: string, statusFilter: BedStatus | "ALL" = bedStatusFilter) => {
      setBedsLoading(true);
      try {
        const list = await api.getBeds(
          propertyId,
          roomId,
          statusFilter === "ALL" ? undefined : statusFilter
        );
        setBeds(list);
      } catch (err) {
        toast.error(
          "Could not load beds",
          err instanceof ApiError ? err.message : undefined
        );
        setBeds([]);
      } finally {
        setBedsLoading(false);
      }
    },
    [propertyId, bedStatusFilter, toast]
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadFloors(false);
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadFloors]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (selectedFloorId) {
        void loadRooms(selectedFloorId, false);
      } else {
        setRooms([]);
        setSelectedRoomId(null);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [selectedFloorId, loadRooms]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      if (selectedRoomId) {
        void loadBeds(selectedRoomId, bedStatusFilter);
      } else {
        setBeds([]);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, [selectedRoomId, bedStatusFilter, loadBeds]);

  // Floor Handlers
  const handleAddFloors = async (e: FormEvent) => {
    e.preventDefault();
    const num = Number(floorInput);
    if (!Number.isInteger(num) || num < 1 || num > 100) {
      toast.error("Enter a valid floor count/number (1–100)");
      return;
    }
    setSavingFloor(true);
    try {
      if (floorMode === "bulk") {
        await api.addFloorsBulk(propertyId, num);
        toast.success("Floors added", `Ensured floors 1 through ${num}.`);
      } else {
        await api.addSingleFloor(propertyId, num);
        toast.success("Floor added", `Added Floor ${num}.`);
      }
      setAddFloorsOpen(false);
      await loadFloors(true);
    } catch (err) {
      toast.error(
        "Could not add floor",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingFloor(false);
    }
  };

  const handleDeleteFloor = async () => {
    if (!floorToDelete) return;
    setDeletingFloor(true);
    try {
      await api.deleteFloor(propertyId, floorToDelete.floor_number);
      toast.success(`Floor ${floorToDelete.floor_number} deleted`);
      setFloorToDelete(null);
      await loadFloors(false);
    } catch (err) {
      toast.error(
        "Could not delete floor",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setDeletingFloor(false);
    }
  };

  // Room Handlers
  const openCreateRoom = () => {
    setEditingRoom(null);
    const nextNum = selectedFloor
      ? selectedFloor.floor_number * 100 + rooms.length + 1
      : rooms.length + 1;
    setRoomNumber(String(nextNum));
    setSharingType("double_sharing");
    setIsAc(false);
    setHasAttachedBath(true);
    setBaseRentRupees("8500");
    setDepositRupees("16000");
    setRoomModalOpen(true);
  };

  const openEditRoom = (room: PropertyRoom) => {
    setEditingRoom(room);
    setRoomNumber(String(room.room_number));
    setSharingType(room.sharing_type);
    setIsAc(room.is_ac);
    setHasAttachedBath(room.has_attached_bathroom);
    setBaseRentRupees(paiseToRupeesInput(room.base_rent_paisa));
    setDepositRupees(paiseToRupeesInput(room.security_deposit_paisa));
    setRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFloorId) return;
    setSavingRoom(true);
    try {
      if (editingRoom) {
        await api.updateRoom(propertyId, selectedFloorId, editingRoom.id, {
          sharing_type: sharingType,
          is_ac: isAc,
          has_attached_bathroom: hasAttachedBath,
          base_rent_paisa: rupeesToPaise(baseRentRupees),
          security_deposit_paisa: rupeesToPaise(depositRupees),
        });
        toast.success(`Room ${editingRoom.room_number} updated`);
      } else {
        const created = await api.createRoom(propertyId, selectedFloorId, {
          room_number: Number(roomNumber),
          sharing_type: sharingType,
          is_ac: isAc,
          has_attached_bathroom: hasAttachedBath,
          base_rent_paisa: rupeesToPaise(baseRentRupees),
          security_deposit_paisa: rupeesToPaise(depositRupees),
        });
        toast.success(`Room ${created.room_number} created`);
        setSelectedRoomId(created.id);
      }
      setRoomModalOpen(false);
      await loadRooms(selectedFloorId, true);
    } catch (err) {
      toast.error(
        editingRoom ? "Room update failed" : "Room creation failed",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingRoom(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!selectedFloorId || !roomToDelete) return;
    setDeletingRoom(true);
    try {
      await api.deleteRoom(propertyId, selectedFloorId, roomToDelete.id);
      toast.success(`Room ${roomToDelete.room_number} deleted`);
      setRoomToDelete(null);
      await loadRooms(selectedFloorId, false);
    } catch (err) {
      toast.error(
        "Could not delete room",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setDeletingRoom(false);
    }
  };

  // Bed Handlers
  const handleCreateBed = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId) return;
    setSavingBed(true);
    try {
      await api.createBed(propertyId, selectedRoomId, {
        bed_code: newBedCode.trim().toUpperCase(),
        rent_override_paise: newBedRent.trim()
          ? rupeesToPaise(newBedRent)
          : null,
        available_from: newBedAvailableFrom || null,
      });
      toast.success(`Bed ${newBedCode.trim().toUpperCase()} added`);
      setCreateBedOpen(false);
      setNewBedCode(String.fromCharCode(65 + ((beds.length + 1) % 26)));
      setNewBedRent("");
      setNewBedAvailableFrom("");
      await loadBeds(selectedRoomId, bedStatusFilter);
    } catch (err) {
      toast.error(
        "Could not create bed",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingBed(false);
    }
  };

  const openEditBed = async (bed: Bed) => {
    setEditBedError(null);
    setLinkedTenancy(null);
    setLinkedLock(null);
    let fresh = bed;
    try {
      fresh = await api.getBedInfo(propertyId, bed.room_id, bed.id);
    } catch {
      // Fallback to cached bed if single-fetch fails
    }
    setEditingBed(fresh);
    setEditBedCode(fresh.bed_code);
    setEditBedStatus(fresh.status);
    setEditBedRent(paiseToRupeesInput(fresh.rent_override_paise));
    setEditBedAvailableFrom(fresh.available_from || "");
    setEditBedLockId(fresh.active_lock_id || "");
    setEditBedTenancyId(fresh.current_tenancy_id || "");

    // Load human-readable tenant / lock holder names from DB
    if (fresh.current_tenancy_id) {
      api
        .getTenancyDetail(fresh.current_tenancy_id)
        .then((t) => setLinkedTenancy(t))
        .catch(() => setLinkedTenancy(null));
    }
    if (fresh.active_lock_id) {
      api
        .getBedLockDetail(fresh.active_lock_id)
        .then((l) => setLinkedLock(l))
        .catch(() => setLinkedLock(null));
    }
  };

  const needsLockId =
    editBedStatus === "LOCKED" || editBedStatus === "ON_NOTICE_LOCKED";
  const needsTenancyId =
    editBedStatus === "OCCUPIED" ||
    editBedStatus === "ON_NOTICE" ||
    editBedStatus === "ON_NOTICE_LOCKED";
  const needsAvailableFrom =
    editBedStatus === "ON_NOTICE" || editBedStatus === "ON_NOTICE_LOCKED";

  const handleUpdateBed = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingBed || !selectedRoomId) return;
    setEditBedError(null);

    if (canUpdateBedStatus && needsLockId && !editBedLockId.trim()) {
      setEditBedError(`Active lock UUID is required for ${editBedStatus}.`);
      return;
    }
    if (canUpdateBedStatus && needsTenancyId && !editBedTenancyId.trim()) {
      setEditBedError(
        `Current tenancy UUID is required for ${editBedStatus}.`
      );
      return;
    }
    if (canUpdateBedStatus && needsAvailableFrom && !editBedAvailableFrom) {
      setEditBedError(`Available-from date is required for ${editBedStatus}.`);
      return;
    }

    setUpdatingBed(true);
    try {
      const payload: Parameters<typeof api.updateBed>[3] = {
        version: editingBed.version,
      };
      if (canSetupRoomsBeds) {
        payload.bed_code = editBedCode.trim().toUpperCase();
        payload.rent_override_paise = editBedRent.trim()
          ? rupeesToPaise(editBedRent)
          : null;
      }
      if (canUpdateBedStatus) {
        payload.status = editBedStatus;
        payload.available_from = editBedAvailableFrom || null;
        payload.active_lock_id = needsLockId ? editBedLockId.trim() : null;
        payload.current_tenancy_id = needsTenancyId
          ? editBedTenancyId.trim()
          : editBedTenancyId.trim() || null;
      }

      await api.updateBed(propertyId, selectedRoomId, editingBed.id, payload);
      toast.success(`Bed ${editBedCode.trim().toUpperCase()} updated`);
      setEditingBed(null);
      await loadBeds(selectedRoomId, bedStatusFilter);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Could not update bed.";
      setEditBedError(msg);
      if (err instanceof ApiError && err.status === 409) {
        loadBeds(selectedRoomId, bedStatusFilter);
      }
    } finally {
      setUpdatingBed(false);
    }
  };

  const handleDeleteBed = async () => {
    if (!bedToDelete || !selectedRoomId) return;
    setDeletingBed(true);
    try {
      await api.deleteBed(
        propertyId,
        selectedRoomId,
        bedToDelete.id,
        bedToDelete.version
      );
      toast.success(`Bed ${bedToDelete.bed_code} deleted`);
      setBedToDelete(null);
      await loadBeds(selectedRoomId, bedStatusFilter);
    } catch (err) {
      toast.error(
        "Could not delete bed",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setDeletingBed(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Floors Strip */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-teal-700" />
            <h2 className="text-sm font-semibold text-zinc-900">Floors</h2>
            <span className="text-xs text-zinc-400">({floors.length})</span>
          </div>
          {canSetupRoomsBeds && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setAddFloorsOpen(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add floors
            </Button>
          )}
        </div>

        {floorsLoading ? (
          <div className="mt-4 flex gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-24" />
            ))}
          </div>
        ) : floors.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-zinc-200 px-4 py-6 text-center text-xs text-zinc-500">
            No floors added yet. Add floors 1..N to start organizing rooms and
            beds.
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            {floors.map((floor) => {
              const active = floor.id === selectedFloorId;
              return (
                <div
                  key={floor.id}
                  className={cn(
                    "group inline-flex items-center rounded-lg border text-sm transition-colors",
                    active
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFloorId(floor.id)}
                    className="cursor-pointer px-3.5 py-1.5 font-medium"
                  >
                    Floor {floor.floor_number}
                  </button>
                  {canSetupRoomsBeds && (
                    <button
                      type="button"
                      onClick={() => setFloorToDelete(floor)}
                      title={`Delete Floor ${floor.floor_number}`}
                      className={cn(
                        "cursor-pointer border-l px-2 py-1.5 opacity-60 transition-opacity hover:opacity-100",
                        active
                          ? "border-white/20 text-white"
                          : "border-zinc-200 text-zinc-500 hover:text-rose-600"
                      )}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Rooms & Beds Split */}
      {selectedFloor && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Rooms List */}
          <Card className="h-fit p-5 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <DoorOpen className="h-4 w-4 text-teal-700" />
                <h2 className="text-sm font-semibold text-zinc-900">
                  Floor {selectedFloor.floor_number} Rooms
                </h2>
              </div>
              {canSetupRoomsBeds && (
                <Button size="sm" variant="secondary" onClick={openCreateRoom}>
                  <Plus className="h-3.5 w-3.5" />
                  Room
                </Button>
              )}
            </div>

            {roomsLoading ? (
              <div className="mt-4 space-y-2.5">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-20" />
                ))}
              </div>
            ) : rooms.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-zinc-200 px-4 py-8 text-center text-xs text-zinc-500">
                No rooms on Floor {selectedFloor.floor_number} yet.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {rooms.map((room) => {
                  const active = room.id === selectedRoomId;
                  return (
                    <div
                      key={room.id}
                      onClick={() => setSelectedRoomId(room.id)}
                      className={cn(
                        "cursor-pointer rounded-xl border p-3.5 transition-all",
                        active
                          ? "border-teal-600 bg-teal-50/50 ring-1 ring-teal-600/15"
                          : "border-zinc-200 bg-white hover:border-zinc-300"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-zinc-900">
                            Room {room.room_number}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {sharingLabel(room.sharing_type)} sharing ·{" "}
                            <span className="tabular-nums font-medium text-zinc-700">
                              {paiseToInr(room.base_rent_paisa)}/mo
                            </span>
                          </p>
                        </div>
                        {canSetupRoomsBeds && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditRoom(room);
                              }}
                              className="cursor-pointer rounded-md p-1 text-zinc-400 hover:bg-white hover:text-zinc-800"
                              title="Edit room"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRoomToDelete(room);
                              }}
                              className="cursor-pointer rounded-md p-1 text-zinc-400 hover:bg-white hover:text-rose-600"
                              title="Delete room"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px]">
                        {room.is_ac && (
                          <span className="inline-flex items-center gap-1 rounded bg-sky-50 px-1.5 py-0.5 font-medium text-sky-700">
                            <Snowflake className="h-3 w-3" />
                            AC
                          </span>
                        )}
                        {room.has_attached_bathroom && (
                          <span className="inline-flex items-center gap-1 rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-600">
                            <Bath className="h-3 w-3" />
                            Attached bath
                          </span>
                        )}
                        {room.security_deposit_paisa !== null && (
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-zinc-600 tabular-nums">
                            Deposit {paiseToInr(room.security_deposit_paisa)}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Beds Grid */}
          <Card className="p-5 lg:col-span-8">
            {!selectedRoom ? (
              <EmptyState
                icon={<BedDouble className="h-5 w-5" />}
                title="Select or create a room"
                description="Choose a room on the left to inspect, add, and update individual beds."
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <BedDouble className="h-4 w-4 text-teal-700" />
                      <h2 className="text-sm font-semibold text-zinc-900">
                        Room {selectedRoom.room_number} — Bed grid
                      </h2>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Base rent {paiseToInr(selectedRoom.base_rent_paisa)}/mo ·
                      Click any bed to inspect or update its state (optimistic
                      concurrency enabled).
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => loadBeds(selectedRoom.id, bedStatusFilter)}
                      title="Refresh beds"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                    {canSetupRoomsBeds && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setNewBedCode(
                            String.fromCharCode(65 + (beds.length % 26))
                          );
                          setNewBedRent("");
                          setNewBedAvailableFrom("");
                          setCreateBedOpen(true);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add bed
                      </Button>
                    )}
                  </div>
                </div>

                {/* Status Filter Pills */}
                <div className="mt-4 flex flex-wrap gap-1.5 border-b border-zinc-100 pb-4">
                  <button
                    type="button"
                    onClick={() => setBedStatusFilter("ALL")}
                    className={cn(
                      "cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors",
                      bedStatusFilter === "ALL"
                        ? "bg-zinc-900 text-white"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70"
                    )}
                  >
                    All
                  </button>
                  {BED_STATUSES.map((st) => {
                    const meta = bedStatusMeta(st);
                    const active = bedStatusFilter === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setBedStatusFilter(st)}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition-colors",
                          active
                            ? "bg-zinc-900 text-white ring-zinc-900"
                            : "bg-white text-zinc-600 ring-zinc-200 hover:bg-zinc-50"
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            active ? "bg-white" : meta.dotClass
                          )}
                        />
                        {meta.label}
                      </button>
                    );
                  })}
                </div>

                {/* Bed Cards */}
                {bedsLoading ? (
                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <Skeleton key={i} className="h-28" />
                    ))}
                  </div>
                ) : beds.length === 0 ? (
                  <div className="mt-5">
                    <EmptyState
                      icon={<BedDouble className="h-5 w-5" />}
                      title={
                        bedStatusFilter === "ALL"
                          ? "No beds in this room"
                          : `No ${bedStatusMeta(bedStatusFilter).label.toLowerCase()} beds`
                      }
                      description={
                        bedStatusFilter === "ALL"
                          ? "Add bed codes like A, B, C to track live status and pricing per bed."
                          : "Switch status filter to All to see other beds in this room."
                      }
                      action={
                        bedStatusFilter === "ALL" && canSetupRoomsBeds && (
                          <Button
                            size="sm"
                            onClick={() => setCreateBedOpen(true)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add first bed
                          </Button>
                        )
                      }
                    />
                  </div>
                ) : (
                  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                    {beds.map((bed) => {
                      const meta = bedStatusMeta(bed.status);
                      const effectiveRent =
                        bed.rent_override_paise ?? selectedRoom.base_rent_paisa;
                      const deletable =
                        canDeleteBed &&
                        (bed.status === "AVAILABLE" || bed.status === "BLOCKED");
                      return (
                        <div
                          key={bed.id}
                          onClick={() => canOpenEditBed && openEditBed(bed)}
                          className={cn(
                            "group flex flex-col justify-between rounded-xl border p-4 transition-all",
                            canOpenEditBed && "cursor-pointer hover:shadow-sm",
                            meta.cardClass
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={cn(
                                  "flex h-9 w-9 items-center justify-center rounded-lg bg-white text-sm font-bold text-zinc-900 shadow-xs ring-1 ring-zinc-200/80"
                                )}
                              >
                                {bed.bed_code}
                              </span>
                              <div>
                                <Badge className={meta.badgeClass}>
                                  <span
                                    className={cn(
                                      "h-1.5 w-1.5 rounded-full",
                                      meta.dotClass
                                    )}
                                  />
                                  {meta.label}
                                </Badge>
                                <span className="mt-1 block font-mono text-[10px] text-zinc-400">
                                  v{bed.version}
                                </span>
                              </div>
                            </div>

                            {deletable && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setBedToDelete(bed);
                                }}
                                className="cursor-pointer rounded-md p-1 text-zinc-400 opacity-0 transition-all hover:bg-white hover:text-rose-600 group-hover:opacity-100"
                                title="Delete bed"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          <div className="mt-4 flex items-end justify-between border-t border-black/5 pt-2.5">
                            <div>
                              <span className="block text-[10px] text-zinc-500">
                                {bed.rent_override_paise !== null
                                  ? "Custom rent"
                                  : "Room rent"}
                              </span>
                              <span className="tabular-nums text-sm font-semibold text-zinc-900">
                                {paiseToInr(effectiveRent)}
                              </span>
                            </div>
                            {bed.available_from && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-600">
                                <Calendar className="h-3 w-3" />
                                {bed.available_from}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      )}

      {/* Add Floors Modal */}
      <Modal
        open={addFloorsOpen}
        onClose={() => setAddFloorsOpen(false)}
        title="Add floors"
        description="Bulk-create floors 1..N or add a single specific floor number."
        size="sm"
      >
        <form onSubmit={handleAddFloors} className="space-y-4">
          <div className="grid grid-cols-2 rounded-lg bg-zinc-100 p-1">
            {(["bulk", "single"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFloorMode(m)}
                className={cn(
                  "cursor-pointer rounded-md py-1.5 text-xs font-medium transition-colors",
                  floorMode === m
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-600"
                )}
              >
                {m === "bulk" ? "Bulk (1 to N)" : "Single floor #"}
              </button>
            ))}
          </div>
          <Field
            label={
              floorMode === "bulk" ? "Number of floors (1–100)" : "Floor number"
            }
            hint={
              floorMode === "bulk"
                ? "Existing floor numbers are safely skipped."
                : "Calls PATCH /property_floor/add-floor/{id}."
            }
            required
          >
            <Input
              type="number"
              min={1}
              max={100}
              value={floorInput}
              onChange={(e) => setFloorInput(e.target.value)}
              required
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setAddFloorsOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingFloor}>
              Add {floorMode === "bulk" ? "floors" : "floor"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Room Create/Edit Modal */}
      <Modal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={
          editingRoom ? `Edit Room ${editingRoom.room_number}` : "Add new room"
        }
        description={
          selectedFloor
            ? `On Floor ${selectedFloor.floor_number}`
            : undefined
        }
      >
        <form onSubmit={handleSaveRoom} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {!editingRoom && (
              <Field label="Room number" required>
                <Input
                  type="number"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  required
                />
              </Field>
            )}
            <Field label="Sharing type" required>
              <Select
                value={sharingType}
                onChange={(e) => setSharingType(e.target.value as SharingType)}
              >
                <option value="single_sharing">Single sharing</option>
                <option value="double_sharing">Double sharing</option>
                <option value="triple_sharing">Triple sharing</option>
                <option value="four_sharing">Four sharing</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Base rent (₹/mo)" required>
              <Input
                type="number"
                min={0}
                value={baseRentRupees}
                onChange={(e) => setBaseRentRupees(e.target.value)}
                required
              />
            </Field>
            <Field label="Security deposit (₹)" required>
              <Input
                type="number"
                min={0}
                value={depositRupees}
                onChange={(e) => setDepositRupees(e.target.value)}
                required
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToggleSwitch
              checked={isAc}
              onChange={setIsAc}
              label="Air conditioned (AC)"
            />
            <ToggleSwitch
              checked={hasAttachedBath}
              onChange={setHasAttachedBath}
              label="Attached bathroom"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setRoomModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingRoom}>
              {editingRoom ? "Save room" : "Create room"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Bed Modal */}
      <Modal
        open={createBedOpen}
        onClose={() => setCreateBedOpen(false)}
        title="Add a bed"
        description={
          selectedRoom
            ? `Adding to Room ${selectedRoom.room_number}`
            : undefined
        }
        size="sm"
      >
        <form onSubmit={handleCreateBed} className="space-y-4">
          <Field
            label="Bed code"
            hint="Automatically uppercased (e.g. A, B, C, W1)"
            required
          >
            <Input
              value={newBedCode}
              onChange={(e) => setNewBedCode(e.target.value)}
              maxLength={20}
              required
            />
          </Field>
          <Field
            label="Rent override (₹/mo, optional)"
            hint="Leave empty to use the room base rent"
          >
            <Input
              type="number"
              min={0}
              placeholder="e.g. 9500"
              value={newBedRent}
              onChange={(e) => setNewBedRent(e.target.value)}
            />
          </Field>
          <Field label="Available from (optional)">
            <Input
              type="date"
              value={newBedAvailableFrom}
              onChange={(e) => setNewBedAvailableFrom(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setCreateBedOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingBed}>
              Create bed
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Bed Modal */}
      <Modal
        open={Boolean(editingBed)}
        onClose={() => setEditingBed(null)}
        title={editingBed ? `Bed ${editingBed.bed_code}` : "Edit bed"}
        description={
          editingBed
            ? `Version ${editingBed.version} · Updated ${formatDateTime(
                editingBed.updated_at
              )}`
            : undefined
        }
      >
        {editingBed && (
          <form onSubmit={handleUpdateBed} className="space-y-4">
            {editBedError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {editBedError}
              </div>
            )}

            {linkedTenancy && linkedTenancy.id === editBedTenancyId.trim() && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/60 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-700">
                    <UserIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-zinc-950">
                      {linkedTenancy.tenant_name || "Current tenant"}
                    </p>
                    <p className="truncate text-[11px] text-zinc-600">
                      {linkedTenancy.tenant_phone || linkedTenancy.tenant_email || "Active tenancy"}
                      {linkedTenancy.check_in_date
                        ? ` · Since ${linkedTenancy.check_in_date}`
                        : ""}
                    </p>
                  </div>
                </div>
                <Badge className="shrink-0 bg-white text-sky-700 ring-sky-200">
                  {linkedTenancy.status.replace(/_/g, " ")}
                </Badge>
              </div>
            )}

            {linkedLock && linkedLock.id === editBedLockId.trim() && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                    <Lock className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-zinc-950">
                      {linkedLock.tenant_name || "Locked by user"}
                    </p>
                    {linkedLock.tenant_phone && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-zinc-600">
                        <Phone className="h-3 w-3" />
                        {linkedLock.tenant_phone}
                      </p>
                    )}
                  </div>
                </div>
                <Badge className="shrink-0 bg-white text-amber-800 ring-amber-200">
                  {linkedLock.status.replace(/_/g, " ")}
                </Badge>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="Bed code"
                hint={
                  !canSetupRoomsBeds
                    ? "Requires room & bed setup permission"
                    : undefined
                }
                required
              >
                <Input
                  value={editBedCode}
                  onChange={(e) => setEditBedCode(e.target.value)}
                  disabled={!canSetupRoomsBeds}
                  required
                />
              </Field>
              <Field
                label="Status"
                hint={
                  !canUpdateBedStatus
                    ? "Requires bed status update permission"
                    : undefined
                }
                required
              >
                <Select
                  value={editBedStatus}
                  onChange={(e) => setEditBedStatus(e.target.value as BedStatus)}
                  disabled={!canUpdateBedStatus}
                >
                  {BED_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {bedStatusMeta(st).label} ({st})
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="Rent override (₹/mo)"
                hint={
                  !canSetupRoomsBeds
                    ? "Owner / room setup only"
                    : "Empty clears override"
                }
              >
                <Input
                  type="number"
                  min={0}
                  value={editBedRent}
                  onChange={(e) => setEditBedRent(e.target.value)}
                  disabled={!canSetupRoomsBeds}
                />
              </Field>
              <Field
                label="Available from"
                required={needsAvailableFrom}
                hint={
                  needsAvailableFrom
                    ? "Required for notice statuses"
                    : "Optional"
                }
              >
                <Input
                  type="date"
                  value={editBedAvailableFrom}
                  onChange={(e) => setEditBedAvailableFrom(e.target.value)}
                  disabled={!canUpdateBedStatus}
                  required={needsAvailableFrom}
                />
              </Field>
            </div>

            {(needsLockId || editBedLockId) && (
              <Field
                label="Active lock UUID"
                required={needsLockId}
                hint={
                  needsLockId
                    ? "Required for LOCKED / ON_NOTICE_LOCKED"
                    : "Will be cleared on save"
                }
              >
                <Input
                  className="font-mono text-xs"
                  placeholder="00000000-0000-0000-0000-000000000000"
                  value={editBedLockId}
                  onChange={(e) => setEditBedLockId(e.target.value)}
                  required={needsLockId}
                />
              </Field>
            )}

            {(needsTenancyId || editBedTenancyId) && (
              <Field
                label="Current tenancy UUID"
                required={needsTenancyId}
                hint="Required for OCCUPIED / ON_NOTICE / ON_NOTICE_LOCKED"
              >
                <Input
                  className="font-mono text-xs"
                  placeholder="00000000-0000-0000-0000-000000000000"
                  value={editBedTenancyId}
                  onChange={(e) => setEditBedTenancyId(e.target.value)}
                  required={needsTenancyId}
                />
              </Field>
            )}

            <div className="flex items-center justify-between border-t border-zinc-100 pt-4">
              {canDeleteBed &&
              (editingBed.status === "AVAILABLE" ||
                editingBed.status === "BLOCKED") ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  onClick={() => {
                    setBedToDelete(editingBed);
                    setEditingBed(null);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete bed
                </Button>
              ) : (
                <span className="text-[11px] text-zinc-400">
                  ID: {editingBed.id.slice(0, 8)}…
                </span>
              )}
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setEditingBed(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={updatingBed}>
                  Save changes
                </Button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(floorToDelete)}
        onClose={() => setFloorToDelete(null)}
        onConfirm={handleDeleteFloor}
        title={`Delete Floor ${floorToDelete?.floor_number}?`}
        description="Deleting a floor removes all rooms and beds on that floor."
        confirmLabel="Delete floor"
        loading={deletingFloor}
      />

      <ConfirmDialog
        open={Boolean(roomToDelete)}
        onClose={() => setRoomToDelete(null)}
        onConfirm={handleDeleteRoom}
        title={`Delete Room ${roomToDelete?.room_number}?`}
        description="Deleting this room removes all beds inside it."
        confirmLabel="Delete room"
        loading={deletingRoom}
      />

      <ConfirmDialog
        open={Boolean(bedToDelete)}
        onClose={() => setBedToDelete(null)}
        onConfirm={handleDeleteBed}
        title={`Delete Bed ${bedToDelete?.bed_code}?`}
        description="This soft-deletes the bed using its current optimistic concurrency version."
        confirmLabel="Delete bed"
        loading={deletingBed}
      />
    </div>
  );
}
