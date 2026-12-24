"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, Field, Input, Select, Textarea, ToggleSwitch } from "./ui";
import { api, ApiError } from "@/lib/api";
import { paiseToInr, paiseToRupeesInput, rupeesToPaise } from "@/lib/format";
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

function parseListInput(value: string): string[] | null {
  const items = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? items : null;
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
  const [amenities, setAmenities] = useState(
    initial?.amenities?.join(", ") || ""
  );
  const [houseRules, setHouseRules] = useState(
    initial?.house_rules?.join(", ") || ""
  );
  const [foodIncluded, setFoodIncluded] = useState(
    Boolean(initial?.food_included)
  );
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    let parsedMenu: Record<string, unknown> | null = null;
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
          amenities: parseListInput(amenities),
          house_rules: parseListInput(houseRules),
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
          amenities: parseListInput(amenities),
          house_rules: parseListInput(houseRules),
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

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {formError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          {formError}
        </div>
      )}

      {/* Basics */}
      <section className="space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Basic details
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {mode === "create" ? (
            <Field label="Property name" error={fieldErrors.name} required>
              <Input
                placeholder="Sunrise Living Koramangala"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                required
              />
            </Field>
          ) : (
            <Field label="Status">
              <Select
                value={status}
                onChange={(e) => setStatus(e.target.value as PropertyStatus)}
              >
                <option value="live">Live</option>
                <option value="draft">Draft</option>
                <option value="pending_verification">Pending verification</option>
                <option value="suspended">Suspended</option>
                <option value="inactive">Inactive</option>
              </Select>
            </Field>
          )}

          <div className="grid grid-cols-2 gap-3">
            {mode === "create" && (
              <Field label="Type" required>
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
            )}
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
        </div>

        <Field label="Description" error={fieldErrors.description}>
          <Textarea
            placeholder="Describe the neighborhood, vibe, rooms, and key highlights..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
          />
        </Field>
      </section>

      {/* Location (create only because PUT update-my-property omits address fields) */}
      {mode === "create" && (
        <section className="space-y-4 border-t border-zinc-100 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Location
          </h3>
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
        </section>
      )}

      {/* Pricing & Billing */}
      <section className="space-y-4 border-t border-zinc-100 pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Pricing & billing policy
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Starting rent (₹/mo)" hint="Stored in paise">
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
          <Field label="Billing mode">
            <Select
              value={billingMode}
              onChange={(e) => setBillingMode(e.target.value as BillingMode)}
            >
              <option value="calendar">Calendar month</option>
              <option value="anniversary">Anniversary</option>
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
          <Field label="Grace days">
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
              placeholder="100"
              value={lateFeePerDay}
              onChange={(e) => setLateFeePerDay(e.target.value)}
            />
          </Field>
          <Field label="Late fee cap (₹)">
            <Input
              type="number"
              min={0}
              placeholder="1500"
              value={lateFeeCap}
              onChange={(e) => setLateFeeCap(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
      </section>

      {/* Extras */}
      <section className="space-y-4 border-t border-zinc-100 pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Amenities, rules & payout
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Amenities" hint="Comma-separated (e.g. WiFi, Laundry, Gym)">
            <Input
              placeholder="WiFi, Power backup, Laundry, CCTV"
              value={amenities}
              onChange={(e) => setAmenities(e.target.value)}
            />
          </Field>
          <Field label="House rules" hint="Comma-separated">
            <Input
              placeholder="No smoking, Visitors till 9 PM"
              value={houseRules}
              onChange={(e) => setHouseRules(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Lock policy"
            hint="Controls token amount, hold hours & payment TTL"
          >
            <Select
              value={lockPolicyId}
              onChange={(e) => setLockPolicyId(e.target.value)}
            >
              <option value="">Use default policy</option>
              {lockPolicies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({paiseToInr(p.token_amount_paise)} ·{" "}
                  {p.hold_hours_near}h/{p.hold_hours_far}h)
                  {p.is_default ? " — Default" : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Payout account ref (optional)">
            <Input
              placeholder="acc_razorpay_..."
              value={payoutRef}
              onChange={(e) => setPayoutRef(e.target.value)}
            />
          </Field>
        </div>

        <Field
          label="Food menu JSON (optional)"
          hint='Weekly format: {"monday": {"breakfast": "Thepla & Chai", "lunch": "Dal Rice", "dinner": "Khichdi"}}'
          error={fieldErrors.food_menu}
        >
          <Textarea
            className="font-mono text-xs"
            placeholder='{"monday": {"breakfast": "Idli, Sambar", "lunch": "Roti, Dal, Rice", "dinner": "Paneer & Paratha"}}'
            value={foodMenuText}
            onChange={(e) => setFoodMenuText(e.target.value)}
          />
        </Field>
      </section>

      <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-4">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={submitting}>
          {mode === "create" ? "Create property" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
