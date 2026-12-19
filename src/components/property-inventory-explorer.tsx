"use client";

import { useMemo, useState } from "react";
import {
  Bath,
  BedDouble,
  Calendar,
  DoorOpen,
  Layers,
  Lock,
  ShieldCheck,
  Snowflake,
} from "lucide-react";
import { Badge, Button, Modal } from "./ui";
import {
  bedStatusMeta,
  cn,
  paiseToInr,
  sharingLabel,
} from "@/lib/format";
import type {
  PropertyBedSummary,
  PropertyFloorDetail,
  PropertyRoomDetail,
} from "@/lib/types";

export interface SelectedBedContext {
  floorNumber: number;
  room: PropertyRoomDetail;
  bed: PropertyBedSummary;
}

export function PropertyInventoryExplorer({
  propertyName,
  floors,
  onBookBed,
}: {
  propertyName: string;
  floors: PropertyFloorDetail[];
  onBookBed: (selection: SelectedBedContext) => void;
}) {
  const [selectedFloorId, setSelectedFloorId] = useState<string>(
    floors[0]?.id ?? ""
  );
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  const stats = useMemo(() => {
    let totalRooms = 0;
    let totalBeds = 0;
    let availableBeds = 0;
    let occupiedBeds = 0;
    let noticeBeds = 0;
    let lockedBeds = 0;
    for (const floor of floors) {
      totalRooms += floor.rooms.length;
      for (const room of floor.rooms) {
        totalBeds += room.beds.length;
        for (const bed of room.beds) {
          if (bed.status === "AVAILABLE") availableBeds++;
          else if (bed.status === "OCCUPIED") occupiedBeds++;
          else if (bed.status === "ON_NOTICE" || bed.status === "ON_NOTICE_LOCKED")
            noticeBeds++;
          else if (bed.status === "LOCKED") lockedBeds++;
        }
      }
    }
    return {
      totalFloors: floors.length,
      totalRooms,
      totalBeds,
      availableBeds,
      occupiedBeds,
      noticeBeds,
      lockedBeds,
    };
  }, [floors]);

  const activeFloor =
    floors.find((f) => f.id === selectedFloorId) || floors[0] || null;

  const visibleRooms = useMemo(() => {
    if (!activeFloor) return [];
    if (!onlyAvailable) return activeFloor.rooms;
    return activeFloor.rooms.filter((room) =>
      room.beds.some(
        (b) => b.status === "AVAILABLE" || b.status === "ON_NOTICE"
      )
    );
  }, [activeFloor, onlyAvailable]);

  return (
    <div
      id="rooms-and-beds"
      className="scroll-mt-24 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm shadow-zinc-900/[0.03]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Layers className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-zinc-950">
              Floors, Rooms & Beds
            </h2>
            <p className="text-xs text-zinc-500">
              Live from database · {stats.totalFloors} floors ·{" "}
              {stats.totalRooms} rooms · {stats.totalBeds} beds
            </p>
          </div>
        </div>

        {stats.totalBeds > 0 && (
          <button
            type="button"
            onClick={() => setOnlyAvailable((v) => !v)}
            className={cn(
              "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
              onlyAvailable
                ? "border-emerald-700 bg-emerald-700 text-white"
                : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-white"
            )}
          >
            {onlyAvailable ? "Showing available & notice" : "Available only"}
          </button>
        )}
      </div>

      {/* Summary Pills */}
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-semibold tabular-nums text-emerald-700 ring-1 ring-emerald-200/70">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {stats.availableBeds} Available
        </span>
        {stats.noticeBeds > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 font-semibold tabular-nums text-orange-700 ring-1 ring-orange-200/70">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
            {stats.noticeBeds} On Notice
          </span>
        )}
        {stats.lockedBeds > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 font-semibold tabular-nums text-amber-700 ring-1 ring-amber-200/70">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            {stats.lockedBeds} Locked
          </span>
        )}
        {stats.occupiedBeds > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 font-semibold tabular-nums text-sky-700 ring-1 ring-sky-200/70">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
            {stats.occupiedBeds} Occupied
          </span>
        )}
      </div>

      {/* Empty State */}
      {floors.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 px-6 py-10 text-center">
          <BedDouble className="mx-auto h-6 w-6 text-zinc-400" />
          <p className="mt-2 text-sm font-semibold text-zinc-800">
            No floors or rooms added yet
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Once the owner adds floors, rooms, and beds for {propertyName}, they
            will appear here automatically from the database.
          </p>
        </div>
      ) : (
        <>
          {/* Floor Selector Tabs */}
          <div className="mt-5 flex flex-wrap gap-2 border-b border-zinc-100 pb-4">
            {floors.map((floor) => {
              const active = activeFloor?.id === floor.id;
              const floorAvail = floor.rooms.reduce(
                (acc, r) =>
                  acc + r.beds.filter((b) => b.status === "AVAILABLE").length,
                0
              );
              return (
                <button
                  key={floor.id}
                  type="button"
                  onClick={() => setSelectedFloorId(floor.id)}
                  className={cn(
                    "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all",
                    active
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "bg-zinc-100/80 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900"
                  )}
                >
                  <span>Floor {floor.floor_number}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                      active
                        ? "bg-white/20 text-white"
                        : floorAvail > 0
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-zinc-200 text-zinc-600"
                    )}
                  >
                    {floorAvail} free
                  </span>
                </button>
              );
            })}
          </div>

          {/* Rooms on Selected Floor */}
          {activeFloor && visibleRooms.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 px-6 py-8 text-center text-xs text-zinc-500">
              {onlyAvailable
                ? `No available or pre-bookable beds on Floor ${activeFloor.floor_number}.`
                : `No rooms configured on Floor ${activeFloor.floor_number} yet.`}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {visibleRooms.map((room) => (
                <div
                  key={room.id}
                  className="rounded-2xl border border-zinc-200/90 bg-zinc-50/40 p-4 sm:p-5"
                >
                  {/* Room Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-teal-700 shadow-xs ring-1 ring-zinc-200/80">
                        <DoorOpen className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-zinc-950">
                            Room {room.room_number}
                          </h3>
                          <Badge className="bg-white text-zinc-700 ring-zinc-200">
                            {sharingLabel(room.sharing_type)} sharing
                          </Badge>
                          {room.is_ac && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 ring-1 ring-sky-200/70">
                              <Snowflake className="h-3 w-3" />
                              AC
                            </span>
                          )}
                          {room.has_attached_bathroom && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                              <Bath className="h-3 w-3" />
                              Attached bath
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                          Base rent{" "}
                          <strong className="font-semibold text-zinc-800">
                            {paiseToInr(room.base_rent_paisa)}/mo
                          </strong>
                          {room.security_deposit_paisa !== null && (
                            <>
                              {" "}
                              · Deposit{" "}
                              <strong className="font-semibold text-zinc-800">
                                {paiseToInr(room.security_deposit_paisa)}
                              </strong>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <span className="text-xs font-medium text-zinc-500 tabular-nums">
                      {room.beds.length}{" "}
                      {room.beds.length === 1 ? "bed" : "beds"}
                    </span>
                  </div>

                  {/* Beds Grid */}
                  {room.beds.length === 0 ? (
                    <div className="mt-4 rounded-xl border border-dashed border-zinc-200 bg-white px-4 py-4 text-center text-xs text-zinc-500">
                      No beds added to Room {room.room_number} yet.
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                      {room.beds.map((bed) => {
                        const meta = bedStatusMeta(bed.status);
                        const effectiveRent =
                          bed.rent_override_paise ?? room.base_rent_paisa;
                        const canBook = bed.status === "AVAILABLE";
                        const canPrebook = bed.status === "ON_NOTICE";

                        return (
                          <div
                            key={bed.id}
                            className={cn(
                              "flex flex-col justify-between rounded-xl border bg-white p-3.5 transition-all",
                              canBook
                                ? "border-emerald-200/90 shadow-xs hover:border-emerald-300 hover:shadow-md hover:shadow-emerald-900/5"
                                : canPrebook
                                ? "border-orange-200/90 shadow-xs hover:border-orange-300"
                                : "border-zinc-200/80 opacity-90"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-950 text-sm font-bold text-white">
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
                                  <p className="mt-1 tabular-nums text-xs font-bold text-zinc-900">
                                    {paiseToInr(effectiveRent)}
                                    <span className="font-normal text-zinc-500">
                                      /mo
                                    </span>
                                  </p>
                                </div>
                              </div>
                            </div>

                            {bed.available_from && (
                              <p className="mt-2.5 inline-flex items-center gap-1 text-[11px] text-zinc-500">
                                <Calendar className="h-3 w-3" />
                                Available from {bed.available_from}
                              </p>
                            )}

                            <div className="mt-3 pt-2.5 border-t border-zinc-100">
                              {canBook ? (
                                <Button
                                  size="sm"
                                  className="w-full"
                                  onClick={() =>
                                    activeFloor &&
                                    onBookBed({
                                      floorNumber: activeFloor.floor_number,
                                      room,
                                      bed,
                                    })
                                  }
                                >
                                  <Lock className="h-3.5 w-3.5" />
                                  Hold Bed · ₹500
                                </Button>
                              ) : canPrebook ? (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  className="w-full border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100"
                                  onClick={() =>
                                    activeFloor &&
                                    onBookBed({
                                      floorNumber: activeFloor.floor_number,
                                      room,
                                      bed,
                                    })
                                  }
                                >
                                  <Calendar className="h-3.5 w-3.5" />
                                  Pre-book · ₹500
                                </Button>
                              ) : (
                                <div className="flex h-8 items-center justify-center rounded-lg bg-zinc-100 text-[11px] font-medium text-zinc-500">
                                  {bed.status === "LOCKED" ||
                                  bed.status === "ON_NOTICE_LOCKED"
                                    ? "Reserved"
                                    : meta.label}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function BookingPreviewModal({
  open,
  onClose,
  propertyName,
  selection,
  ownerEmail,
}: {
  open: boolean;
  onClose: () => void;
  propertyName: string;
  selection: SelectedBedContext | null;
  ownerEmail?: string;
}) {
  if (!selection) return null;
  const effectiveRent =
    selection.bed.rent_override_paise ?? selection.room.base_rent_paisa;
  const isPrebook = selection.bed.status === "ON_NOTICE";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isPrebook
          ? `Pre-book Bed ${selection.bed.bed_code}`
          : `Hold Bed ${selection.bed.bed_code}`
      }
      description={`${propertyName} · Floor ${selection.floorNumber} · Room ${selection.room.room_number}`}
      size="sm"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-zinc-500">Room & Sharing</dt>
              <dd className="font-semibold text-zinc-900">
                Room {selection.room.room_number} ·{" "}
                {sharingLabel(selection.room.sharing_type)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Bed Code</dt>
              <dd className="font-semibold text-zinc-900">
                {selection.bed.bed_code}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Monthly Rent</dt>
              <dd className="tabular-nums font-semibold text-zinc-900">
                {paiseToInr(effectiveRent)}/mo
              </dd>
            </div>
            {selection.room.security_deposit_paisa !== null && (
              <div className="flex justify-between">
                <dt className="text-zinc-500">Security Deposit</dt>
                <dd className="tabular-nums font-semibold text-zinc-900">
                  {paiseToInr(selection.room.security_deposit_paisa)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-zinc-200 pt-2.5">
              <dt className="font-medium text-zinc-700">Refundable Hold Token</dt>
              <dd className="tabular-nums text-sm font-bold text-teal-800">
                ₹500
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/60 p-3.5 text-xs leading-relaxed text-teal-900">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
          <p>
            Online ₹500 bed-lock checkout and payment webhooks aren&apos;t
            enabled on the backend yet. You can contact the owner directly right
            now to reserve this bed.
          </p>
        </div>

        <div className="flex gap-2 pt-1">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Close
          </Button>
          {ownerEmail && (
            <a
              href={`mailto:${ownerEmail}?subject=${encodeURIComponent(
                `Booking Request: ${propertyName} - Room ${selection.room.room_number} Bed ${selection.bed.bed_code}`
              )}`}
              className="inline-flex h-9.5 flex-1 items-center justify-center rounded-lg bg-teal-700 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-teal-800"
            >
              Email Owner
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}
