"use client";

import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  Check,
  Code2,
  CreditCard,
  Home,
  MapPin,
  Plus,
  Shield,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import { Button, Card, Field, Input, Select, Textarea, ToggleSwitch } from "./ui";
import { api, ApiError } from "@/lib/api";
import { cn, paiseToInr, paiseToRupeesInput, rupeesToPaise } from "@/lib/format";
import type {
  BillingMode,
  LockPolicy,
  Property,
  PropertyBasePayload,
  PropertyGender,
  PropertyStatus,
  PropertyType,
  UpdatePropertyPayload,
} from "@/lib/types";

const SUGGESTED_AMENITIES = [
  "High-Speed Wi-Fi",
  "AC",
  "Power Backup",
  "Lift",
  "Washing Machine",
  "Parking",
  "CCTV",
  "Biometric Access",
  "RO Water",
  "Housekeeping",
  "Cafeteria",
  "Gym",
];

const WEEK_DAYS = [
  { key: "monday", short: "Mon", label: "Monday" },
  { key: "tuesday", short: "Tue", label: "Tuesday" },
  { key: "wednesday", short: "Wed", label: "Wednesday" },
  { key: "thursday", short: "Thu", label: "Thursday" },
  { key: "friday", short: "Fri", label: "Friday" },
  { key: "saturday", short: "Sat", label: "Saturday" },
  { key: "sunday", short: "Sun", label: "Sunday" },
] as const;

type DayMeals = {
  breakfast?: string;
  lunch?: string;
  snacks?: string;
  dinner?: string;
};

type MenuMap = Record<string, DayMeals>;

function normalizeMenu(raw: unknown): MenuMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: MenuMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const dayKey = k.trim().toLowerCase();
    if (!dayKey) continue;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const rec = v as Record<string, unknown>;
      out[dayKey] = {
        breakfast: typeof rec.breakfast === "string" ? rec.breakfast : "",
        lunch: typeof rec.lunch === "string" ? rec.lunch : "",
        snacks: typeof rec.snacks === "string" ? rec.snacks : "",
        dinner: typeof rec.dinner === "string" ? rec.dinner : "",
      };
    } else if (typeof v === "string") {
      try {
        const parsed = JSON.parse(v);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const rec = parsed as Record<string, unknown>;
          out[dayKey] = {
            breakfast: typeof rec.breakfast === "string" ? rec.breakfast : "",
            lunch: typeof rec.lunch === "string" ? rec.lunch : "",
            snacks: typeof rec.snacks === "string" ? rec.snacks : "",
            dinner: typeof rec.dinner === "string" ? rec.dinner : "",
          };
          continue;
        }
      } catch {
        // Fallback single text description under lunch
      }
      out[dayKey] = { lunch: v };
    }
  }
  return out;
}

function serializeMenu(menu: MenuMap): Record<string, unknown> | null {
  const cleaned: Record<string, Record<string, string>> = {};
  for (const [day, meals] of Object.entries(menu)) {
    const dayObj: Record<string, string> = {};
    if (meals.breakfast?.trim()) dayObj.breakfast = meals.breakfast.trim();
    if (meals.lunch?.trim()) dayObj.lunch = meals.lunch.trim();
    if (meals.snacks?.trim()) dayObj.snacks = meals.snacks.trim();
    if (meals.dinner?.trim()) dayObj.dinner = meals.dinner.trim();
    if (Object.keys(dayObj).length > 0) cleaned[day] = dayObj;
  }
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

function dayHasMeals(meals?: DayMeals): boolean {
  if (!meals) return false;
  return Boolean(
    meals.breakfast?.trim() ||
      meals.lunch?.trim() ||
      meals.snacks?.trim() ||
      meals.dinner?.trim()
  );
}

function SectionHeading({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
          {icon}
        </span>
        <div>
          <h3 className="text-sm font-semibold text-zinc-950">{title}</h3>
          <p className="text-xs text-zinc-500">{description}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

export function PropertyForm({
  mode,
  initial,
  onSubmitCreate,
  onSubmitUpdate,
  onCancel,
}: {
  mode: "create" | "edit";
  initial?: Property;
  onSubmitCreate?: (payload: PropertyBasePayload) => Promise<void>;
  onSubmitUpdate?: (payload: UpdatePropertyPayload) => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(initial?.name || "");
  const [propertyType, setPropertyType] = useState<PropertyType>(
    initial?.property_type || "pg"
  );
  const [genderType, setGenderType] = useState<PropertyGender>(
    initial?.gender_type || "both"
  );
  const [status, setStatus] = useState<PropertyStatus>(
    initial?.status || "live"
  );
  const [description, setDescription] = useState(initial?.description || "");
  const [address, setAddress] = useState(initial?.address || "");
  const [locality, setLocality] = useState(initial?.locality || "");
  const [city, setCity] = useState(initial?.city || "");
  const [stateName, setStateName] = useState(initial?.state || "");
  const [pincode, setPincode] = useState(initial?.pincode || "");
  const [lat, setLat] = useState(
    initial?.geographical_coordinates?.lat !== undefined
      ? String(initial.geographical_coordinates.lat)
      : ""
  );
  const [lng, setLng] = useState(
    initial?.geographical_coordinates?.lng !== undefined
      ? String(initial.geographical_coordinates.lng)
      : ""
  );

  // Amenities & Rules chip/list builders
  const [amenitiesList, setAmenitiesList] = useState<string[]>(
    initial?.amenities ? [...initial.amenities] : []
  );
  const [amenityDraft, setAmenityDraft] = useState("");

  const [rulesList, setRulesList] = useState<string[]>(
    initial?.house_rules ? [...initial.house_rules] : []
  );
  const [ruleDraft, setRuleDraft] = useState("");

  // Food menu visual builder + optional raw JSON mode
  const [foodIncluded, setFoodIncluded] = useState(
    Boolean(initial?.food_included)
  );
  const [menuMap, setMenuMap] = useState<MenuMap>(() =>
    normalizeMenu(initial?.food_menu)
  );
  const [activeDay, setActiveDay] = useState<string>("monday");
  const [rawJsonMode, setRawJsonMode] = useState(false);
  const [foodMenuText, setFoodMenuText] = useState(
    initial?.food_menu ? JSON.stringify(initial.food_menu, null, 2) : ""
  );

  const [electricityIncluded, setElectricityIncluded] = useState(
    Boolean(initial?.electricity_included)
  );
  const [billingMode, setBillingMode] = useState<BillingMode>(
    initial?.billing_mode || "calendar"
  );
  const [graceDays, setGraceDays] = useState(
    String(initial?.rent_due_grace_days ?? 3)
  );
  const [lateFeePerDay, setLateFeePerDay] = useState(
    paiseToRupeesInput(initial?.late_fee_per_day_paisa)
  );
  const [lateFeeCap, setLateFeeCap] = useState(
    paiseToRupeesInput(initial?.late_fee_cap_paisa)
  );
  const [noticePeriodDays, setNoticePeriodDays] = useState(
    String(initial?.notice_period_days ?? 15)
  );
  const [chargeNoticeShortfall, setChargeNoticeShortfall] = useState(
    initial?.charge_notice_shortfall ?? true
  );
  const [lockPolicyId, setLockPolicyId] = useState(
    initial?.lock_policy_id || ""
  );
  const [lockPolicies, setLockPolicies] = useState<LockPolicy[]>([]);
  const [payoutRef, setPayoutRef] = useState(
    initial?.payout_account_reference || ""
  );
  const [minRentRupees, setMinRentRupees] = useState(
    paiseToRupeesInput(initial?.min_rent_paisa)
  );
  const [availableBeds, setAvailableBeds] = useState(
    String(initial?.available_beds_count ?? 0)
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    api
      .listLockPolicies()
      .then((list) => {
        if (active) setLockPolicies(list);
      })
      .catch(() => {
        // Optional dropdown enrichment
      });
    return () => {
      active = false;
    };
  }, []);

  const addAmenity = (value: string) => {
    const clean = value.trim();
    if (!clean) return;
    if (amenitiesList.some((a) => a.toLowerCase() === clean.toLowerCase())) {
      setAmenityDraft("");
      return;
    }
    setAmenitiesList((prev) => [...prev, clean]);
    setAmenityDraft("");
  };

  const toggleSuggestedAmenity = (value: string) => {
    const exists = amenitiesList.some(
      (a) => a.toLowerCase() === value.toLowerCase()
    );
    if (exists) {
      setAmenitiesList((prev) =>
        prev.filter((a) => a.toLowerCase() !== value.toLowerCase())
      );
    } else {
      setAmenitiesList((prev) => [...prev, value]);
    }
  };

  const addRule = () => {
    const clean = ruleDraft.trim();
    if (!clean) return;
    if (rulesList.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      setRuleDraft("");
      return;
    }
    setRulesList((prev) => [...prev, clean]);
    setRuleDraft("");
  };

  const handleMealChange = (
    day: string,
    meal: keyof DayMeals,
    value: string
  ) => {
    setMenuMap((prev) => ({
      ...prev,
      [day]: {
        ...(prev[day] || {}),
        [meal]: value,
      },
    }));
  };

  const toggleRawJsonMode = () => {
    if (!rawJsonMode) {
      const serialized = serializeMenu(menuMap);
      setFoodMenuText(serialized ? JSON.stringify(serialized, null, 2) : "");
      setRawJsonMode(true);
    } else {
      if (foodMenuText.trim()) {
        try {
          const parsed = JSON.parse(foodMenuText);
          setMenuMap(normalizeMenu(parsed));
          setFieldErrors((prev) => {
            const next = { ...prev };
            delete next.food_menu;
            return next;
          });
        } catch {
          setFieldErrors({
            food_menu: "Fix JSON syntax before switching back to visual editor.",
          });
          return;
        }
      } else {
        setMenuMap({});
      }
      setRawJsonMode(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    let parsedMenu: Record<string, unknown> | null = null;
    if (rawJsonMode) {
      if (foodMenuText.trim()) {
        try {
          const obj = JSON.parse(foodMenuText);
          if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
            setFieldErrors({ food_menu: "Food menu must be a JSON object." });
            return;
          }
          parsedMenu = obj as Record<string, unknown>;
        } catch {
          setFieldErrors({ food_menu: "Invalid JSON syntax." });
          return;
        }
      }
    } else {
      parsedMenu = serializeMenu(menuMap);
    }

    // Flush any pending unsaved text in amenity/rule drafts cleanly
    const finalAmenities = [...amenitiesList];
    if (
      amenityDraft.trim() &&
      !finalAmenities.some(
        (a) => a.toLowerCase() === amenityDraft.trim().toLowerCase()
      )
    ) {
      finalAmenities.push(amenityDraft.trim());
    }
    const finalRules = [...rulesList];
    if (
      ruleDraft.trim() &&
      !finalRules.some((r) => r.toLowerCase() === ruleDraft.trim().toLowerCase())
    ) {
      finalRules.push(ruleDraft.trim());
    }

    setSubmitting(true);
    try {
      if (mode === "create" && onSubmitCreate) {
        const hasCoords = lat.trim() !== "" && lng.trim() !== "";
        const payload: PropertyBasePayload = {
          name: name.trim(),
          property_type: propertyType,
          gender_type: genderType,
          description: description.trim() || null,
          address: address.trim(),
          locality: locality.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: pincode.trim(),
          geographical_coordinates: hasCoords
            ? { lat: Number(lat), lng: Number(lng) }
            : null,
          amenities: finalAmenities.length > 0 ? finalAmenities : null,
          house_rules: finalRules.length > 0 ? finalRules : null,
          food_included: foodIncluded,
          food_menu: parsedMenu,
          billing_mode: billingMode,
          rent_due_grace_days: Number(graceDays) || 0,
          late_fee_per_day_paisa: rupeesToPaise(lateFeePerDay || 0),
          late_fee_cap_paisa: rupeesToPaise(lateFeeCap || 0),
          electricity_included: electricityIncluded,
          notice_period_days: Number(noticePeriodDays) || 0,
          charge_notice_shortfall: chargeNoticeShortfall,
          lock_policy_id: lockPolicyId.trim() || null,
          payout_account_reference: payoutRef.trim() || null,
          min_rent_paisa: rupeesToPaise(minRentRupees || 0),
          available_beds_count: Number(availableBeds) || 0,
        };
        await onSubmitCreate(payload);
      } else if (mode === "edit" && initial && onSubmitUpdate) {
        const payload: UpdatePropertyPayload = {
          property_id: initial.id,
          gender_type: genderType,
          description: description.trim() || null,
          amenities: finalAmenities.length > 0 ? finalAmenities : null,
          house_rules: finalRules.length > 0 ? finalRules : null,
          food_included: foodIncluded,
          food_menu: parsedMenu,
          billing_mode: billingMode,
          rent_due_grace_days: Number(graceDays) || 0,
          late_fee_per_day_paisa: rupeesToPaise(lateFeePerDay || 0),
          late_fee_cap_paisa: rupeesToPaise(lateFeeCap || 0),
          electricity_included: electricityIncluded,
          notice_period_days: Number(noticePeriodDays) || 0,
          charge_notice_shortfall: chargeNoticeShortfall,
          lock_policy_id: lockPolicyId.trim() || null,
          payout_account_reference: payoutRef.trim() || null,
          min_rent_paisa: rupeesToPaise(minRentRupees || 0),
          available_beds_count: Number(availableBeds) || 0,
          status,
        };
        await onSubmitUpdate(payload);
        setAmenitiesList(finalAmenities);
        setAmenityDraft("");
        setRulesList(finalRules);
        setRuleDraft("");
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setFormError("Could not save property.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeDayMeta = WEEK_DAYS.find((d) => d.key === activeDay) || WEEK_DAYS[0];
  const activeDayMeals = menuMap[activeDay] || {};

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {formError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {formError}
        </div>
      )}

      {/* 1. Listing Basics */}
      <Card className="space-y-5 p-5 sm:p-6">
        <SectionHeading
          icon={<Home className="h-4.5 w-4.5" />}
          title="Listing basics"
          description="Control visibility, tenant eligibility, and how your stay reads to residents."
        />

        {mode === "create" ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field
              label="Property name"
              error={fieldErrors.name}
              required
            >
              <Input
                placeholder="Sunrise Living Koramangala"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                required
              />
            </Field>
            <Field label="Property type" required>
              <Select
                value={propertyType}
                onChange={(e) =>
                  setPropertyType(e.target.value as PropertyType)
                }
              >
                <option value="pg">PG</option>
                <option value="hostel">Hostel</option>
                <option value="co_living">Co-living</option>
              </Select>
            </Field>
            <Field label="Gender policy" required>
              <Select
                value={genderType}
                onChange={(e) =>
                  setGenderType(e.target.value as PropertyGender)
                }
              >
                <option value="both">Unisex</option>
                <option value="male">Men only</option>
                <option value="female">Women only</option>
              </Select>
            </Field>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Listing status">
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as PropertyStatus)}
              >
                <option value="live">Live — visible on Explore</option>
                <option value="draft">Draft — hidden</option>
                <option value="pending_verification">Pending verification</option>
                <option value="suspended">Suspended</option>
                <option value="inactive">Inactive</option>
              </Select>
            </Field>
            <Field label="Gender policy" required>
              <Select
                value={genderType}
                onChange={(e) =>
                  setGenderType(e.target.value as PropertyGender)
                }
              >
                <option value="both">Unisex</option>
                <option value="male">Men only</option>
                <option value="female">Women only</option>
              </Select>
            </Field>
          </div>
        )}

        <Field
          label="Description"
          hint={`${description.length}/1000 characters`}
          error={fieldErrors.description}
        >
          <Textarea
            rows={3}
            placeholder="Describe the neighborhood, vibe, rooms, and key highlights..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
          />
        </Field>
      </Card>

      {/* 2. Location (Create only) */}
      {mode === "create" && (
        <Card className="space-y-5 p-5 sm:p-6">
          <SectionHeading
            icon={<MapPin className="h-4.5 w-4.5" />}
            title="Location"
            description="Address and map coordinates used for search and directions."
          />
          <Field label="Street address" error={fieldErrors.address} required>
            <Input
              placeholder="42, 5th Cross, 6th Block"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              minLength={5}
              required
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Locality" error={fieldErrors.locality} required>
              <Input
                placeholder="Koramangala"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                required
              />
            </Field>
            <Field label="City" error={fieldErrors.city} required>
              <Input
                placeholder="Bengaluru"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
              />
            </Field>
            <Field label="State" error={fieldErrors.state} required>
              <Input
                placeholder="Karnataka"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                required
              />
            </Field>
            <Field label="Pincode" error={fieldErrors.pincode} required>
              <Input
                placeholder="560095"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                minLength={4}
                required
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Latitude (optional)" hint="e.g. 12.9352">
              <Input
                type="number"
                step="any"
                min={-90}
                max={90}
                placeholder="12.9352"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
              />
            </Field>
            <Field label="Longitude (optional)" hint="e.g. 77.6245">
              <Input
                type="number"
                step="any"
                min={-180}
                max={180}
                placeholder="77.6245"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
              />
            </Field>
          </div>
        </Card>
      )}

      {/* 3. Pricing, Billing & Lock Policy */}
      <Card className="space-y-5 p-5 sm:p-6">
        <SectionHeading
          icon={<CreditCard className="h-4.5 w-4.5" />}
          title="Pricing & billing policy"
          description="Set monthly rent cycles, late fees, notice rules, and bed-lock terms."
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Starting rent (₹/mo)">
            <Input
              type="number"
              min={0}
              placeholder="8500"
              value={minRentRupees}
              onChange={(e) => setMinRentRupees(e.target.value)}
            />
          </Field>
          <Field label="Available beds">
            <Input
              type="number"
              min={0}
              value={availableBeds}
              onChange={(e) => setAvailableBeds(e.target.value)}
            />
          </Field>
          <Field label="Billing cycle">
            <Select
              value={billingMode}
              onChange={(e) => setBillingMode(e.target.value as BillingMode)}
            >
              <option value="calendar">Calendar month</option>
              <option value="anniversary">Anniversary date</option>
            </Select>
          </Field>
          <Field label="Notice period (days)">
            <Input
              type="number"
              min={0}
              max={365}
              value={noticePeriodDays}
              onChange={(e) => setNoticePeriodDays(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Grace period (days)">
            <Input
              type="number"
              min={0}
              max={31}
              value={graceDays}
              onChange={(e) => setGraceDays(e.target.value)}
            />
          </Field>
          <Field label="Late fee / day (₹)">
            <Input
              type="number"
              min={0}
              placeholder="50"
              value={lateFeePerDay}
              onChange={(e) => setLateFeePerDay(e.target.value)}
            />
          </Field>
          <Field label="Late fee cap (₹)">
            <Input
              type="number"
              min={0}
              placeholder="1000"
              value={lateFeeCap}
              onChange={(e) => setLateFeeCap(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Bed-lock policy"
            hint="Token amount, hold duration & payment window"
          >
            <Select
              value={lockPolicyId}
              onChange={(e) => setLockPolicyId(e.target.value)}
            >
              <option value="">Use platform default policy</option>
              {lockPolicies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({paiseToInr(p.token_amount_paise)} ·{" "}
                  {p.hold_hours_near}h/{p.hold_hours_far}h)
                  {p.is_default ? " — Default" : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Payout account ref (optional)"
            hint="Linked bank or gateway account ID"
          >
            <Input
              placeholder="acc_..."
              value={payoutRef}
              onChange={(e) => setPayoutRef(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
          <ToggleSwitch
            checked={foodIncluded}
            onChange={setFoodIncluded}
            label="Food included"
          />
          <ToggleSwitch
            checked={electricityIncluded}
            onChange={setElectricityIncluded}
            label="Electricity included"
          />
          <ToggleSwitch
            checked={chargeNoticeShortfall}
            onChange={setChargeNoticeShortfall}
            label="Notice shortfall fee"
          />
        </div>
      </Card>

      {/* 4. Amenities & House Rules */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Amenities Chip Builder */}
        <Card className="space-y-4 p-5 sm:p-6">
          <SectionHeading
            icon={<Sparkles className="h-4.5 w-4.5" />}
            title="Amenities"
            description="Tap quick suggestions or add your own."
          />

          {/* Selected Chips */}
          {amenitiesList.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {amenitiesList.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-900 ring-1 ring-teal-200/80"
                >
                  {item}
                  <button
                    type="button"
                    onClick={() =>
                      setAmenitiesList((prev) => prev.filter((a) => a !== item))
                    }
                    className="cursor-pointer rounded-full p-0.5 text-teal-700 hover:bg-teal-100 hover:text-teal-950"
                    aria-label={`Remove ${item}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-400">No amenities added yet.</p>
          )}

          {/* Add Custom Amenity */}
          <div className="flex gap-2">
            <Input
              placeholder="Add custom amenity (e.g. Study Desk)"
              value={amenityDraft}
              onChange={(e) => setAmenityDraft(e.target.value)}
              onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addAmenity(amenityDraft);
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              className="shrink-0"
              onClick={() => addAmenity(amenityDraft)}
            >
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>

          {/* Quick-Add Suggestions */}
          <div className="border-t border-zinc-100 pt-3">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Quick add
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_AMENITIES.map((s) => {
                const selected = amenitiesList.some(
                  (a) => a.toLowerCase() === s.toLowerCase()
                );
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSuggestedAmenity(s)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors",
                      selected
                        ? "bg-zinc-900 text-white"
                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-950"
                    )}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    {s}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        {/* House Rules List Builder */}
        <Card className="space-y-4 p-5 sm:p-6">
          <SectionHeading
            icon={<Shield className="h-4.5 w-4.5" />}
            title="House rules"
            description="Clear guidelines residents agree to during their stay."
          />

          {rulesList.length > 0 ? (
            <ul className="space-y-2">
              {rulesList.map((rule, idx) => (
                <li
                  key={`${rule}-${idx}`}
                  className="flex items-start justify-between gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-700/10 text-[10px] font-bold tabular-nums text-teal-800">
                      {idx + 1}
                    </span>
                    <span className="text-xs leading-relaxed text-zinc-800">
                      {rule}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setRulesList((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="shrink-0 cursor-pointer rounded-md p-1 text-zinc-400 hover:bg-white hover:text-rose-600"
                    aria-label="Remove rule"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-zinc-400">No house rules added yet.</p>
          )}

          <div className="flex gap-2">
            <Input
              placeholder="e.g. Visitors allowed till 9:00 PM"
              value={ruleDraft}
              onChange={(e) => setRuleDraft(e.target.value)}
              onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addRule();
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              className="shrink-0"
              onClick={addRule}
            >
              <Plus className="h-4 w-4" />
              Add
            </Button>
          </div>
        </Card>
      </div>

      {/* 5. Weekly Food Menu Builder */}
      <Card className="space-y-4 p-5 sm:p-6">
        <SectionHeading
          icon={<Utensils className="h-4.5 w-4.5" />}
          title="Weekly food menu"
          description="Set daily meals easily — residents see this formatted beautifully on your listing."
          action={
            <button
              type="button"
              onClick={toggleRawJsonMode}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-[11px] font-medium text-zinc-600 transition-colors hover:bg-white hover:text-zinc-950"
            >
              <Code2 className="h-3.5 w-3.5" />
              {rawJsonMode ? "Visual editor" : "Edit raw JSON"}
            </button>
          }
        />

        {fieldErrors.food_menu && (
          <p className="text-xs font-medium text-rose-600">
            {fieldErrors.food_menu}
          </p>
        )}

        {rawJsonMode ? (
          <Textarea
            rows={7}
            className="font-mono text-xs"
            placeholder='{"monday": {"breakfast": "Idli, Sambar", "lunch": "Roti, Dal, Rice", "dinner": "Paneer & Paratha"}}'
            value={foodMenuText}
            onChange={(e) => setFoodMenuText(e.target.value)}
          />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5 rounded-xl bg-zinc-100/80 p-1.5">
              {WEEK_DAYS.map((day) => {
                const active = activeDay === day.key;
                const filled = dayHasMeals(menuMap[day.key]);
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => setActiveDay(day.key)}
                    className={cn(
                      "inline-flex flex-1 min-w-[60px] cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
                      active
                        ? "bg-zinc-950 text-white shadow-xs"
                        : "text-zinc-600 hover:bg-white hover:text-zinc-950"
                    )}
                  >
                    <span>{day.short}</span>
                    {filled && (
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          active ? "bg-emerald-300" : "bg-emerald-500"
                        )}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={`${activeDayMeta.label} — Breakfast`}>
                <Input
                  placeholder="e.g. Poha, Curd & Masala Chai"
                  value={activeDayMeals.breakfast || ""}
                  onChange={(e) =>
                    handleMealChange(activeDay, "breakfast", e.target.value)
                  }
                />
              </Field>
              <Field label={`${activeDayMeta.label} — Lunch`}>
                <Input
                  placeholder="e.g. Roti, Dal Tadka, Rice & Sabzi"
                  value={activeDayMeals.lunch || ""}
                  onChange={(e) =>
                    handleMealChange(activeDay, "lunch", e.target.value)
                  }
                />
              </Field>
              <Field label={`${activeDayMeta.label} — Evening snacks`}>
                <Input
                  placeholder="e.g. Samosa / Fruit & Tea"
                  value={activeDayMeals.snacks || ""}
                  onChange={(e) =>
                    handleMealChange(activeDay, "snacks", e.target.value)
                  }
                />
              </Field>
              <Field label={`${activeDayMeta.label} — Dinner`}>
                <Input
                  placeholder="e.g. Paneer Bhurji, Paratha & Salad"
                  value={activeDayMeals.dinner || ""}
                  onChange={(e) =>
                    handleMealChange(activeDay, "dinner", e.target.value)
                  }
                />
              </Field>
            </div>
          </div>
        )}
      </Card>

      {/* Sticky Save Action Bar */}
      <div className="sticky bottom-4 z-20 flex items-center justify-between gap-3 rounded-2xl border border-zinc-200/90 bg-[#faf6f0]/95 px-5 py-3.5 shadow-lg shadow-zinc-900/5 backdrop-blur-md">
        <p className="text-xs text-zinc-500">
          Changes apply immediately to your live listing and billing rules.
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {onCancel && (
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button type="submit" loading={submitting} className="px-6">
            {mode === "create" ? "Create property" : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}
