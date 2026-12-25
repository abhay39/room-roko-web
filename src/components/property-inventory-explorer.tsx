"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bath,
  BedDouble,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  DoorOpen,
  Layers,
  LocateFixed,
  Lock,
  LogIn,
  ShieldCheck,
  Snowflake,
} from "lucide-react";
import { useAuth } from "./auth-provider";
import { useToast } from "./toast-provider";
import { Badge, Button, Modal } from "./ui";
import { WithdrawalQuotaCard } from "./withdrawal-quota-card";
import { api, ApiError } from "@/lib/api";
import {
  bedStatusMeta,
  cn,
  paiseToInr,
  sharingLabel,
} from "@/lib/format";
import type {
  BedLock,
  LockPolicy,
  PropertyBedSummary,
  PropertyFloorDetail,
  PropertyRoomDetail,
  WithdrawalQuota,
} from "@/lib/types";

export interface SelectedBedContext {
  floorNumber: number;
  room: PropertyRoomDetail;
  bed: PropertyBedSummary;
}

export function PropertyInventoryExplorer({
  propertyName,
  floors,
  lockPolicy,
  lockedBedIds,
  onBookBed,
}: {
  propertyName: string;
  floors: PropertyFloorDetail[];
  lockPolicy?: LockPolicy | null;
  lockedBedIds?: Set<string>;
  onBookBed: (selection: SelectedBedContext) => void;
}) {
  const [selectedFloorId, setSelectedFloorId] = useState<string>(
    floors[0]?.id ?? ""
  );
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const floorStripRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateFloorScrollState = () => {
    const el = floorStripRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateFloorScrollState();
    window.addEventListener("resize", updateFloorScrollState);
    return () => window.removeEventListener("resize", updateFloorScrollState);
  }, [floors.length]);

  const scrollFloorStrip = (dir: -1 | 1) => {
    const el = floorStripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 240, behavior: "smooth" });
  };

  const tokenLabel = paiseToInr(lockPolicy?.token_amount_paise ?? 50000);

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
          if (lockedBedIds?.has(bed.id)) {
            lockedBeds++;
          } else if (bed.status === "AVAILABLE") {
            availableBeds++;
          } else if (bed.status === "OCCUPIED") {
            occupiedBeds++;
          } else if (
            bed.status === "ON_NOTICE" ||
            bed.status === "ON_NOTICE_LOCKED"
          ) {
            noticeBeds++;
          } else if (bed.status === "LOCKED") {
            lockedBeds++;
          }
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
  }, [floors, lockedBedIds]);

  const activeFloor =
    floors.find((f) => f.id === selectedFloorId) || floors[0] || null;

  const visibleRooms = useMemo(() => {
    if (!activeFloor) return [];
    if (!onlyAvailable) return activeFloor.rooms;
    return activeFloor.rooms.filter((room) =>
      room.beds.some(
        (b) =>
          !lockedBedIds?.has(b.id) &&
          (b.status === "AVAILABLE" || b.status === "ON_NOTICE")
      )
    );
  }, [activeFloor, onlyAvailable, lockedBedIds]);

  const activeFloorFreeBeds = useMemo(() => {
    if (!activeFloor) return 0;
    return activeFloor.rooms.reduce(
      (acc, r) =>
        acc +
        r.beds.filter(
          (b) => !lockedBedIds?.has(b.id) && b.status === "AVAILABLE"
        ).length,
      0
    );
  }, [activeFloor, lockedBedIds]);

  return (
    <div
      id="rooms-and-beds"
      className="scroll-mt-24 rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm shadow-zinc-900/[0.03] sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
            <Layers className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-zinc-950">
              Floors, Rooms & Beds
            </h2>
            <p className="text-xs text-zinc-500">
              {stats.totalFloors} floors · {stats.totalRooms} rooms ·{" "}
              {stats.totalBeds} beds
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stats.totalBeds > 0 && (
            <button
              type="button"
              onClick={() => setOnlyAvailable((v) => !v)}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all",
                onlyAvailable
                  ? "border-emerald-700 bg-emerald-700 text-white shadow-xs"
                  : "border-zinc-200 bg-zinc-50/80 text-zinc-700 hover:border-zinc-300 hover:bg-white"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  onlyAvailable ? "bg-emerald-200" : "bg-emerald-500"
                )}
              />
              {onlyAvailable ? "Available only" : "Show available only"}
            </button>
          )}
        </div>
      </div>

      {/* Availability Breakdown Strip */}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 font-medium tabular-nums text-emerald-700 ring-1 ring-emerald-200/70">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          {stats.availableBeds} Available
        </span>
        {stats.noticeBeds > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-2.5 py-1 font-medium tabular-nums text-orange-700 ring-1 ring-orange-200/70">
            <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
            {stats.noticeBeds} On Notice
          </span>
        )}
        {stats.lockedBeds > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-medium tabular-nums text-amber-700 ring-1 ring-amber-200/70">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            {stats.lockedBeds} Locked
          </span>
        )}
        {stats.occupiedBeds > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-1 font-medium tabular-nums text-sky-700 ring-1 ring-sky-200/70">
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
            will appear here automatically.
          </p>
        </div>
      ) : (
        <>
          {/* Compact Elevator-Style Floor Selector */}
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-zinc-200/70 bg-zinc-50/80 p-1.5">
            <span className="shrink-0 pl-2.5 pr-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Floor
            </span>

            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollFloorStrip(-1)}
                aria-label="Previous floors"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white text-zinc-700 shadow-xs ring-1 ring-zinc-200/80 transition-colors hover:bg-zinc-100"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}

            <div
              ref={floorStripRef}
              onScroll={updateFloorScrollState}
              className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {floors.map((floor) => {
                const active = activeFloor?.id === floor.id;
                const floorAvail = floor.rooms.reduce(
                  (acc, r) =>
                    acc +
                    r.beds.filter(
                      (b) => !lockedBedIds?.has(b.id) && b.status === "AVAILABLE"
                    ).length,
                  0
                );
                return (
                  <button
                    key={floor.id}
                    type="button"
                    title={`Floor ${floor.floor_number} · ${floorAvail} beds free`}
                    onClick={(e) => {
                      setSelectedFloorId(floor.id);
                      e.currentTarget.scrollIntoView({
                        behavior: "smooth",
                        inline: "nearest",
                        block: "nearest",
                      });
                    }}
                    className={cn(
                      "inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all",
                      active
                        ? "bg-zinc-950 text-white shadow-sm"
                        : "bg-transparent text-zinc-600 hover:bg-white hover:text-zinc-950 hover:shadow-xs"
                    )}
                  >
                    <span className="tabular-nums">{floor.floor_number}</span>
                    <span
                      className={cn(
                        "inline-flex h-4 min-w-[1.125rem] items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums",
                        active
                          ? "bg-emerald-400/25 text-emerald-200"
                          : floorAvail > 0
                          ? "bg-emerald-100/90 text-emerald-700"
                          : "bg-zinc-200/80 text-zinc-500"
                      )}
                    >
                      {floorAvail}
                    </span>
                  </button>
                );
              })}
            </div>

            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollFloorStrip(1)}
                aria-label="More floors"
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-white text-zinc-700 shadow-xs ring-1 ring-zinc-200/80 transition-colors hover:bg-zinc-100"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Active Floor Context Sub-header */}
          {activeFloor && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs">
              <p className="font-semibold text-zinc-900">
                Floor {activeFloor.floor_number}
                <span className="ml-2 font-normal text-zinc-500">
                  {visibleRooms.length}{" "}
                  {visibleRooms.length === 1 ? "room" : "rooms"} ·{" "}
                  <span
                    className={
                      activeFloorFreeBeds > 0
                        ? "font-medium text-emerald-700"
                        : "text-zinc-500"
                    }
                  >
                    {activeFloorFreeBeds} free
                  </span>
                </span>
              </p>
              <p className="text-[11px] text-zinc-400">
                Green badge indicates free beds
              </p>
            </div>
          )}

          {/* Rooms on Selected Floor */}
          {activeFloor && visibleRooms.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 px-6 py-8 text-center text-xs text-zinc-500">
              {onlyAvailable
                ? `No available or pre-bookable beds on Floor ${activeFloor.floor_number}.`
                : `No rooms configured on Floor ${activeFloor.floor_number} yet.`}
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {visibleRooms.map((room) => {
                const isSingleBedRoom = room.beds.length === 1;
                const roomFreeCount = room.beds.filter(
                  (b) => !lockedBedIds?.has(b.id) && b.status === "AVAILABLE"
                ).length;

                // Compact Horizontal Row Card for Single-Bed Rooms (strict 2-line left stack)
                if (isSingleBedRoom) {
                  const bed = room.beds[0];
                  const justLocked = Boolean(lockedBedIds?.has(bed.id));
                  const displayStatus = justLocked ? "LOCKED" : bed.status;
                  const meta = bedStatusMeta(displayStatus);
                  const effectiveRent =
                    bed.rent_override_paise ?? room.base_rent_paisa;
                  const canBook = !justLocked && bed.status === "AVAILABLE";
                  const canPrebook = !justLocked && bed.status === "ON_NOTICE";

                  return (
                    <div
                      key={room.id}
                      className={cn(
                        "flex flex-col gap-4 rounded-2xl border bg-white p-4 transition-all sm:flex-row sm:items-center sm:justify-between",
                        canBook
                          ? "border-zinc-200/90 hover:border-teal-300/80 hover:shadow-md hover:shadow-zinc-900/[0.04]"
                          : justLocked
                          ? "border-amber-300 bg-amber-50/30"
                          : canPrebook
                          ? "border-orange-200/90 hover:border-orange-300"
                          : "border-zinc-200/70 bg-zinc-50/50"
                      )}
                    >
                      {/* Left: Strict 2-Line Room Summary */}
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className={cn(
                            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1",
                            canBook
                              ? "bg-teal-50/80 text-teal-700 ring-teal-100"
                              : justLocked
                              ? "bg-amber-100 text-amber-700 ring-amber-200"
                              : "bg-zinc-100 text-zinc-500 ring-zinc-200/70"
                          )}
                        >
                          <DoorOpen className="h-5 w-5" />
                        </span>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="text-sm font-bold text-zinc-950">
                              Room {room.room_number}
                            </h3>
                            <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-600">
                              Bed {bed.bed_code}
                            </span>
                            <Badge className="bg-zinc-50 text-zinc-700 ring-zinc-200">
                              {sharingLabel(room.sharing_type)}
                            </Badge>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-500 tabular-nums">
                            {room.is_ac && (
                              <span className="inline-flex items-center gap-1 font-medium text-sky-700">
                                <Snowflake className="h-3 w-3" />
                                AC
                              </span>
                            )}
                            {room.has_attached_bathroom && (
                              <span className="inline-flex items-center gap-1 text-zinc-600">
                                <Bath className="h-3 w-3" />
                                Attached bath
                              </span>
                            )}
                            {room.security_deposit_paisa !== null && (
                              <span>
                                Deposit{" "}
                                <strong className="font-medium text-zinc-700">
                                  {paiseToInr(room.security_deposit_paisa)}
                                </strong>
                              </span>
                            )}
                            {bed.available_from && (
                              <span className="inline-flex items-center gap-1 text-orange-700">
                                <Calendar className="h-3 w-3" />
                                Free from {bed.available_from}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Rent, Status & CTA */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 sm:shrink-0 sm:flex-nowrap sm:justify-end sm:border-t-0 sm:pt-0">
                        <div className="sm:text-right">
                          <p className="tabular-nums text-base font-bold text-zinc-950">
                            {paiseToInr(effectiveRent)}
                            <span className="text-xs font-normal text-zinc-500">
                              /mo
                            </span>
                          </p>
                          <div className="mt-0.5 sm:flex sm:justify-end">
                            <Badge className={meta.badgeClass}>
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  meta.dotClass
                                )}
                              />
                              {justLocked ? "Locked by you" : meta.label}
                            </Badge>
                          </div>
                        </div>

                        {canBook ? (
                          <Button
                            size="sm"
                            className="h-10 shrink-0 px-4"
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
                            Hold Bed · {tokenLabel}
                          </Button>
                        ) : canPrebook ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-10 shrink-0 border-orange-200 bg-orange-50 px-4 text-orange-800 hover:bg-orange-100"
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
                            Pre-book · {tokenLabel}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  );
                }

                // Multi-Bed Room Card with Full-Width Balanced Bed Grid
                const bedGridCols =
                  room.beds.length === 2
                    ? "sm:grid-cols-2"
                    : room.beds.length === 3
                    ? "sm:grid-cols-2 md:grid-cols-3"
                    : "sm:grid-cols-2";

                return (
                  <div
                    key={room.id}
                    className="rounded-2xl border border-zinc-200/90 bg-zinc-50/45 p-4"
                  >
                    {/* Strict 2-Line Room Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-700 shadow-xs ring-1 ring-zinc-200/80">
                          <DoorOpen className="h-5 w-5" />
                        </span>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="text-sm font-bold text-zinc-950">
                              Room {room.room_number}
                            </h3>
                            <Badge className="bg-white text-zinc-700 ring-zinc-200">
                              {sharingLabel(room.sharing_type)}
                            </Badge>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-500 tabular-nums">
                            {room.is_ac && (
                              <span className="inline-flex items-center gap-1 font-medium text-sky-700">
                                <Snowflake className="h-3 w-3" />
                                AC
                              </span>
                            )}
                            {room.has_attached_bathroom && (
                              <span className="inline-flex items-center gap-1 text-zinc-600">
                                <Bath className="h-3 w-3" />
                                Attached bath
                              </span>
                            )}
                            <span>
                              Base{" "}
                              <strong className="font-semibold text-zinc-800">
                                {paiseToInr(room.base_rent_paisa)}/mo
                              </strong>
                            </span>
                            {room.security_deposit_paisa !== null && (
                              <span>
                                Deposit{" "}
                                <strong className="font-semibold text-zinc-800">
                                  {paiseToInr(room.security_deposit_paisa)}
                                </strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {room.beds.length > 0 && (
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums",
                            roomFreeCount > 0
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70"
                              : "bg-zinc-200/70 text-zinc-600"
                          )}
                        >
                          {roomFreeCount > 0
                            ? `${roomFreeCount}/${room.beds.length} free`
                            : "Full"}
                        </span>
                      )}
                    </div>

                    {/* Beds Grid */}
                    {room.beds.length === 0 ? (
                      <div className="mt-3.5 rounded-xl border border-dashed border-zinc-200 bg-white px-4 py-4 text-center text-xs text-zinc-500">
                        No beds added to Room {room.room_number} yet.
                      </div>
                    ) : (
                      <div
                        className={cn(
                          "mt-3.5 grid grid-cols-1 gap-2.5",
                          bedGridCols
                        )}
                      >
                        {room.beds.map((bed) => {
                          const justLocked = Boolean(lockedBedIds?.has(bed.id));
                          const displayStatus = justLocked
                            ? "LOCKED"
                            : bed.status;
                          const meta = bedStatusMeta(displayStatus);
                          const effectiveRent =
                            bed.rent_override_paise ?? room.base_rent_paisa;
                          const canBook =
                            !justLocked && bed.status === "AVAILABLE";
                          const canPrebook =
                            !justLocked && bed.status === "ON_NOTICE";

                          return (
                            <div
                              key={bed.id}
                              className={cn(
                                "flex flex-col justify-between gap-3 rounded-xl border bg-white p-3.5 transition-all",
                                canBook
                                  ? "border-emerald-200/90 shadow-xs hover:border-teal-300 hover:shadow-md hover:shadow-zinc-900/[0.04]"
                                  : justLocked
                                  ? "border-amber-300 bg-amber-50/40"
                                  : canPrebook
                                  ? "border-orange-200/90 hover:border-orange-300"
                                  : "border-zinc-200/70 bg-zinc-50/70"
                              )}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className={cn(
                                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white",
                                      justLocked
                                        ? "bg-amber-600"
                                        : canBook
                                        ? "bg-zinc-950"
                                        : "bg-zinc-400"
                                    )}
                                  >
                                    {bed.bed_code}
                                  </span>
                                  <div>
                                    <p className="tabular-nums text-sm font-bold text-zinc-950">
                                      {paiseToInr(effectiveRent)}
                                      <span className="text-[11px] font-normal text-zinc-500">
                                        /mo
                                      </span>
                                    </p>
                                    <Badge
                                      className={cn("mt-0.5", meta.badgeClass)}
                                    >
                                      <span
                                        className={cn(
                                          "h-1.5 w-1.5 rounded-full",
                                          meta.dotClass
                                        )}
                                      />
                                      {justLocked ? "Locked by you" : meta.label}
                                    </Badge>
                                  </div>
                                </div>
                              </div>

                              {bed.available_from && (
                                <p className="inline-flex items-center gap-1 text-[11px] text-orange-700">
                                  <Calendar className="h-3 w-3" />
                                  Available from {bed.available_from}
                                </p>
                              )}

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
                                  Hold Bed · {tokenLabel}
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
                                  Pre-book · {tokenLabel}
                                </Button>
                              ) : (
                                <p
                                  className={cn(
                                    "border-t border-zinc-100 pt-2 text-center text-[11px] font-medium",
                                    justLocked
                                      ? "text-amber-700"
                                      : "text-zinc-400"
                                  )}
                                >
                                  {justLocked
                                    ? "Hold initiated by you"
                                    : bed.status === "LOCKED" ||
                                      bed.status === "ON_NOTICE_LOCKED"
                                    ? "Currently reserved"
                                    : bed.status === "OCCUPIED"
                                    ? "Currently occupied"
                                    : meta.label}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function useCountdown(targetIso: string | null | undefined): string | null {
  const [remaining, setRemaining] = useState<string | null>(null);

  useEffect(() => {
    if (!targetIso) return;
    const targetMs = new Date(targetIso).getTime();
    if (Number.isNaN(targetMs)) return;

    const tick = () => {
      const diff = Math.max(0, targetMs - Date.now());
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setRemaining(`${mins}:${String(secs).padStart(2, "0")}`);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [targetIso]);

  return remaining;
}

export function BookingPreviewModal({
  open,
  onClose,
  propertyName,
  propertySlug,
  selection,
  lockPolicy,
  onLocked,
}: {
  open: boolean;
  onClose: () => void;
  propertyName: string;
  propertySlug: string;
  selection: SelectedBedContext | null;
  lockPolicy?: LockPolicy | null;
  ownerEmail?: string;
  onLocked?: (lock: BedLock) => void;
}) {
  const { user } = useAuth();
  const toast = useToast();

  const [geo, setGeo] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdLock, setCreatedLock] = useState<BedLock | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [quota, setQuota] = useState<WithdrawalQuota | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    let active = true;
    api
      .getWithdrawalQuota()
      .then((q) => {
        if (active) setQuota(q);
      })
      .catch(() => {
        // Optional trust banner
      });
    return () => {
      active = false;
    };
  }, [open, user]);

  const countdown = useCountdown(createdLock?.payment_expires_at);

  const handleClose = () => {
    setError(null);
    setGeoError(null);
    setCreatedLock(null);
    onClose();
  };

  if (!selection) return null;

  const effectiveRent =
    selection.bed.rent_override_paise ?? selection.room.base_rent_paisa;
  const tokenPaise = lockPolicy?.token_amount_paise ?? 50000;
  const isPrebook = selection.bed.status === "ON_NOTICE";

  const handleGetLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("Location sharing is not supported by your browser.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        });
        setLocating(false);
      },
      (err) => {
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. You can still hold the bed with the standard window."
            : "Could not read your location right now."
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleLockBed = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const lock = await api.createBedLock({
        bed_id: selection.bed.id,
        lat: geo?.lat ?? null,
        lng: geo?.lng ?? null,
        location_accuracy_m: geo?.accuracy ?? null,
        mock_location: false,
        token_amount_paise: tokenPaise,
      });
      setCreatedLock(lock);
      onLocked?.(lock);
      toast.success(
        `Bed ${selection.bed.bed_code} locked!`,
        `Complete payment within ${lockPolicy?.payment_ttl_minutes ?? 10} minutes.`
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Could not lock this bed. Please try again.";
      setError(msg);
      toast.error("Bed lock failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLockId = async () => {
    if (!createdLock) return;
    try {
      await navigator.clipboard.writeText(createdLock.id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        createdLock
          ? `Bed ${selection.bed.bed_code} hold initiated`
          : isPrebook
          ? `Pre-book Bed ${selection.bed.bed_code}`
          : `Hold Bed ${selection.bed.bed_code}`
      }
      description={`${propertyName} · Floor ${selection.floorNumber} · Room ${selection.room.room_number}`}
      size="sm"
    >
      {createdLock ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-5 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <h3 className="mt-2.5 text-base font-bold text-emerald-950">
              Hold created — awaiting payment
            </h3>
            <p className="mt-1 text-xs text-emerald-800/80">
              Status: <strong>{createdLock.status}</strong> · Lock saved to database
            </p>
            {countdown && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold tabular-nums text-amber-800 ring-1 ring-amber-200">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                Payment window: {countdown} left
              </div>
            )}
          </div>

          <dl className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-zinc-500">Lock ID</dt>
              <dd className="flex items-center gap-1">
                <code className="font-mono text-[11px] font-semibold text-zinc-800">
                  {createdLock.id.slice(0, 12)}…
                </code>
                <button
                  type="button"
                  onClick={handleCopyLockId}
                  className="cursor-pointer rounded p-1 text-zinc-500 hover:bg-white hover:text-zinc-900"
                  title="Copy full Lock ID"
                >
                  {copiedId ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Token Amount</dt>
              <dd className="tabular-nums font-bold text-teal-800">
                {paiseToInr(createdLock.token_amount_paise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Locked Rent Snapshot</dt>
              <dd className="tabular-nums font-semibold text-zinc-900">
                {paiseToInr(createdLock.listed_rent_paise)}/mo
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Locked Deposit Snapshot</dt>
              <dd className="tabular-nums font-semibold text-zinc-900">
                {paiseToInr(createdLock.listed_deposit_paise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Hold Window</dt>
              <dd className="font-semibold text-zinc-900">
                {createdLock.hold_hours ?? "—"} hours
                {createdLock.is_near === false
                  ? " (far)"
                  : createdLock.is_near === true
                  ? " (near)"
                  : ""}
              </dd>
            </div>
            {createdLock.distance_km !== null && (
              <div className="flex justify-between">
                <dt className="text-zinc-500">Calculated Distance</dt>
                <dd className="tabular-nums font-semibold text-zinc-900">
                  {createdLock.distance_km} km away
                </dd>
              </div>
            )}
          </dl>

          <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-900">
            Payment gateway checkout isn&apos;t connected yet, so this lock is
            saved in <code className="font-mono">INITIATED</code> status until
            payment TTL expires.
          </p>

          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={handleClose}>
              Done
            </Button>
            <Link
              href="/bookings"
              className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white hover:bg-teal-800"
            >
              View lock history
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Price Summary */}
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
              {lockPolicy && (
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Hold Window</dt>
                  <dd className="font-semibold text-zinc-800">
                    {lockPolicy.hold_hours_near}h near /{" "}
                    {lockPolicy.hold_hours_far}h far
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-zinc-200 pt-2.5">
                <dt className="font-medium text-zinc-700">
                  Refundable Hold Token
                </dt>
                <dd className="tabular-nums text-sm font-bold text-teal-800">
                  {paiseToInr(tokenPaise)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Optional GPS location for far-distance hold window */}
          <div className="rounded-xl border border-zinc-200/80 bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-900">
                  Travelling from far away?
                </p>
                <p className="text-[11px] text-zinc-500">
                  Share location to unlock up to{" "}
                  {lockPolicy?.hold_hours_far ?? 24}h hold if beyond{" "}
                  {lockPolicy?.near_radius_km ?? 25} km.
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={locating}
                onClick={handleGetLocation}
                className="shrink-0"
              >
                <LocateFixed className="h-3.5 w-3.5 text-teal-700" />
                {geo ? "Updated" : "Share"}
              </Button>
            </div>
            {geo && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                <Check className="h-3 w-3" />
                Location attached ({geo.lat.toFixed(3)}, {geo.lng.toFixed(3)} ·
                ±{geo.accuracy}m)
              </p>
            )}
            {geoError && (
              <p className="mt-2 text-[11px] text-amber-700">{geoError}</p>
            )}
          </div>

          {user && quota && <WithdrawalQuotaCard quota={quota} compact />}

          {lockPolicy && (
            <div className="flex items-start gap-2 rounded-xl border border-teal-200/70 bg-teal-50/50 p-3 text-[11px] leading-relaxed text-teal-900">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <span>
                <strong>{lockPolicy.name}:</strong>{" "}
                {lockPolicy.payment_ttl_minutes} min to complete payment ·{" "}
                {lockPolicy.free_withdrawals_per_month} free withdrawals/month
                {lockPolicy.withdraw_fee_paise > 0
                  ? ` (then ${paiseToInr(lockPolicy.withdraw_fee_paise)} fee)`
                  : ""}
                .
              </span>
            </div>
          )}

          {!user ? (
            <div className="flex gap-2 pt-1">
              <Button variant="secondary" className="flex-1" onClick={handleClose}>
                Cancel
              </Button>
              <Link
                href={`/auth?mode=login&next=${encodeURIComponent(
                  `/properties/${propertySlug}`
                )}`}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-medium text-white shadow-sm hover:bg-teal-800"
              >
                <LogIn className="h-4 w-4" />
                Sign in to lock
              </Link>
            </div>
          ) : (
            <div className="flex gap-2 pt-1">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={handleClose}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                loading={submitting}
                onClick={handleLockBed}
              >
                <Lock className="h-3.5 w-3.5" />
                Lock Bed · {paiseToInr(tokenPaise)}
              </Button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
