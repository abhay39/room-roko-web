"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, CheckCircle2, ShieldCheck } from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import {
  Button,
  Card,
  Field,
  Input,
  Select,
  ToggleSwitch,
} from "@/components/ui";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/format";
import type { UserGender } from "@/lib/types";

function AuthPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login, register } = useAuth();
  const toast = useToast();

  const modeParam =
    searchParams.get("mode") === "register" ? "register" : "login";
  const [modeOverride, setModeOverride] = useState<"login" | "register" | null>(
    null
  );
  const mode = modeOverride ?? modeParam;
  const setMode = (next: "login" | "register") => {
    setModeOverride(next);
    router.replace(`/auth?mode=${next}`, { scroll: false });
  };
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [gender, setGender] = useState<UserGender>("male");
  const [role, setRole] = useState<"tenant" | "owner">("owner");
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);

  useEffect(() => {
    if (user) {
      const next = searchParams.get("next");
      if (next && next.startsWith("/")) {
        router.replace(next);
      } else if (["owner", "admin", "caretaker"].includes(user.role)) {
        router.replace("/dashboard");
      } else {
        router.replace("/");
      }
    }
  }, [user, router, searchParams]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const me = await login({ email: loginEmail.trim(), password: loginPassword });
      toast.success(`Welcome back, ${me.full_name}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setFormError("Unable to sign in. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const me = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        phone_number: phone.trim(),
        password,
        gender,
        role,
        whatsapp_opt_in: whatsappOptIn,
      });
      toast.success("Account created", `Signed in as ${me.full_name}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setFormError("Unable to create account. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto grid min-h-[calc(100vh-8.5rem)] max-w-5xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
      <div className="hidden space-y-6 lg:col-span-5 lg:block">
        <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
          <Building2 className="h-3.5 w-3.5" />
          RoomRoko Platform
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-zinc-950">
          Coming home starts with feeling safe, seen & settled.
        </h1>
        <p className="text-sm leading-relaxed text-zinc-600">
          Browse verified listings as a tenant, or sign up as a property owner to
          set up floors, rooms, individual beds, and caretaker permissions.
        </p>

        <ul className="space-y-3 pt-2 text-sm text-zinc-700">
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>Cursor-paginated property search with rent, food & utility filters</span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>Floor → room → bed inventory with optimistic concurrency versions</span>
          </li>
          <li className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>Scoped property staff roles and granular caretaker permissions</span>
          </li>
        </ul>
      </div>

      <div className="mx-auto w-full max-w-md lg:col-span-7 lg:ml-auto">
        <Card className="p-6 sm:p-8">
          <div className="mb-6 grid grid-cols-2 rounded-lg bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setFormError(null);
                setFieldErrors({});
              }}
              className={cn(
                "cursor-pointer rounded-md py-1.5 text-sm font-medium transition-colors",
                mode === "login"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-600 hover:text-zinc-900"
              )}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setFormError(null);
                setFieldErrors({});
              }}
              className={cn(
                "cursor-pointer rounded-md py-1.5 text-sm font-medium transition-colors",
                mode === "register"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-600 hover:text-zinc-900"
              )}
            >
              Create account
            </button>
          </div>

          {formError && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {formError}
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-zinc-950">
                  Welcome back
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Enter your RoomRoko account credentials.
                </p>
              </div>

              <Field label="Email" error={fieldErrors.email} required>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  required
                />
              </Field>

              <Field label="Password" error={fieldErrors.password} required>
                <Input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Minimum 8 characters"
                  minLength={8}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                />
              </Field>

              <Button type="submit" size="lg" className="w-full" loading={submitting}>
                Sign in
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-zinc-950">
                  Create your account
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Public signup supports tenant and property owner accounts.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(["owner", "tenant"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={cn(
                      "cursor-pointer rounded-lg border px-3 py-2.5 text-left transition-colors",
                      role === r
                        ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600/20"
                        : "border-zinc-200 bg-white hover:border-zinc-300"
                    )}
                  >
                    <span className="block text-sm font-medium capitalize text-zinc-900">
                      {r}
                    </span>
                    <span className="block text-[11px] text-zinc-500">
                      {r === "owner" ? "List & manage PGs" : "Find & browse rooms"}
                    </span>
                  </button>
                ))}
              </div>

              <Field label="Full name" error={fieldErrors.full_name} required>
                <Input
                  placeholder="Aarav Sharma"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                />
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Email" error={fieldErrors.email} required>
                  <Input
                    type="email"
                    autoComplete="email"
                    placeholder="aarav@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </Field>
                <Field
                  label="Mobile number"
                  hint="10-digit Indian mobile"
                  error={fieldErrors.phone_number}
                  required
                >
                  <Input
                    type="tel"
                    placeholder="+919876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </Field>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Password" error={fieldErrors.password} required>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    placeholder="Min. 8 characters"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Gender" error={fieldErrors.gender} required>
                  <Select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as UserGender)}
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </Select>
                </Field>
              </div>

              <ToggleSwitch
                checked={whatsappOptIn}
                onChange={setWhatsappOptIn}
                label="WhatsApp updates"
                description="Receive vacancy alerts and booking notifications"
              />

              <Button type="submit" size="lg" className="w-full" loading={submitting}>
                Create {role} account
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="h-96 animate-pulse rounded-2xl bg-zinc-200/70" />
        </div>
      }
    >
      <AuthPageContent />
    </Suspense>
  );
}
