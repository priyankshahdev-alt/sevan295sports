import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  CreditCard,
  Eye,
  Loader2,
  Lock,
  MessageSquare,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";

import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { PROFILE_UPDATED_EVENT } from "@/components/dashboard/profile-completion-banner";
import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SkeletonBlock } from "@/components/ui/states";
import { api, type ProfileEditRequest, type ProfileInput, type ProfileResponse, type ProfileStatus } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatDateTime, initials, roleLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

type ProfileForm = {
  name: string;
  email: string;
  phone: string;
  alternativeNumber: string;
  avatarUrl: string;
  playerInitials: string;
  dateOfBirth: string;
  bloodGroup: string;
  instagram: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
  playingStyle: string;
  jerseyNumber: string;
  jerseyName: string;
  sleeveType: string;
  tshirtSize: string;
  trackPantSize: string;
};

const fieldClass =
  "h-11 w-full rounded-xl border border-line bg-white px-3.5 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-ink aria-invalid:border-red-400 aria-invalid:bg-red-50";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const playingStyles = ["Batsman", "Bowler", "All-rounder", "Wicketkeeper"];
const sleeveTypes = ["Full Sleeve", "Half Sleeve"];
const tshirtSizes = ["S (36)", "M (40)", "L (44)", "XL (48)", "XXL (52)"];
const trackPantSizes = ["S (30)", "M (32)", "L (34)", "XL (36)", "XXL (38)"];
const OTHER_SIZE = "Other";

function FieldLabel({ htmlFor, children, required = true }: { htmlFor: string; children: ReactNode; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-ink">
      {children}
      {required ? (
        <span className="ml-0.5 text-red-500" aria-hidden>*</span>
      ) : (
        <span className="ml-1 font-normal text-ink-soft">(optional)</span>
      )}
    </label>
  );
}

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line py-2.5 last:border-0">
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className="max-w-[65%] break-words text-right text-xs font-semibold text-ink">{value || "—"}</dd>
    </div>
  );
}

function emptyForm(): ProfileForm {
  return {
    name: "",
    email: "",
    phone: "",
    alternativeNumber: "",
    avatarUrl: "",
    playerInitials: "",
    dateOfBirth: "",
    bloodGroup: "",
    instagram: "",
    emergencyContactName: "",
    emergencyContactNumber: "",
    playingStyle: "",
    jerseyNumber: "",
    jerseyName: "",
    sleeveType: "",
    tshirtSize: "",
    trackPantSize: "",
  };
}

function formFromResponse(data: ProfileResponse): ProfileForm {
  const profile = data.profile;
  return {
    name: data.user.name,
    email: data.user.email,
    phone: data.user.phone ?? "",
    alternativeNumber: profile?.alternativeNumber ?? "",
    avatarUrl: data.user.avatarUrl ?? "",
    playerInitials: profile?.playerInitials ?? "",
    dateOfBirth: profile?.dateOfBirth ?? "",
    bloodGroup: profile?.bloodGroup ?? "",
    instagram: profile?.instagram ?? "",
    emergencyContactName: profile?.emergencyContactName ?? "",
    emergencyContactNumber: profile?.emergencyContactNumber ?? "",
    playingStyle: profile?.playingStyle ?? "",
    jerseyNumber: profile?.jerseyNumber ?? "",
    jerseyName: profile?.jerseyName ?? "",
    sleeveType: profile?.sleeveType ?? "",
    tshirtSize: profile?.tshirtSize ?? "",
    trackPantSize: profile?.trackPantSize ?? "",
  };
}

function resizeImage(dataUrl: string, maxSize: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Could not process the image."));
        return;
      }
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
      context.drawImage(image, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    image.onerror = () => reject(new Error("Could not read the image."));
    image.src = dataUrl;
  });
}

export function DashboardProfilePage() {
  const { user, token, refresh } = useAuth();
  const [form, setForm] = useState<ProfileForm>(() =>
    user
      ? {
          ...emptyForm(),
          name: user.name,
          email: user.email,
          phone: user.phone ?? "",
          avatarUrl: user.avatarUrl ?? "",
        }
      : emptyForm(),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [status, setStatus] = useState<ProfileStatus | null>(null);
  const [editRequest, setEditRequest] = useState<ProfileEditRequest | null>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [joinedTeam, setJoinedTeam] = useState<string | null>(null);
  const [savedOpen, setSavedOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestMessage, setRequestMessage] = useState("");
  const [requesting, setRequesting] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [invalidFields, setInvalidFields] = useState<Set<string>>(new Set());
  const [tshirtCustomMode, setTshirtCustomMode] = useState(false);
  const [tshirtCustomValue, setTshirtCustomValue] = useState("");
  const [trackCustomMode, setTrackCustomMode] = useState(false);
  const [trackCustomValue, setTrackCustomValue] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const applyLoadedForm = (data: ProfileResponse) => {
    const next = formFromResponse(data);
    setForm(next);
    const nextTshirtCustom = Boolean(next.tshirtSize) && !tshirtSizes.includes(next.tshirtSize);
    const nextTrackCustom = Boolean(next.trackPantSize) && !trackPantSizes.includes(next.trackPantSize);
    setTshirtCustomMode(nextTshirtCustom);
    setTshirtCustomValue(nextTshirtCustom ? next.tshirtSize : "");
    setTrackCustomMode(nextTrackCustom);
    setTrackCustomValue(nextTrackCustom ? next.trackPantSize : "");
  };

  useEffect(() => {
    let active = true;
    if (!token) return;
    setLoading(true);
    api
      .profile(token)
      .then((data) => {
        if (!active) return;
        applyLoadedForm(data);
        setStatus(data.status);
        setEditRequest(data.request);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load your profile.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const locked = Boolean(status?.isPlayer && !status.canEdit);

  useEffect(() => {
    let active = true;
    if (!token || !user) return;
    Promise.all([api.teams(), api.players()])
      .then(([teams, players]) => {
        if (!active) return;
        const player = players.find((item) => item.userId === user.id);
        const team = teams.find((item) => item.id === player?.teamId);
        setJoinedTeam(team?.name ?? null);
      })
      .catch(() => {
        if (active) setJoinedTeam(null);
      });
    return () => {
      active = false;
    };
  }, [token, user]);

  useEffect(() => {
    if (!locked || !token) return;
    const timer = window.setInterval(() => {
      api
        .profile(token)
        .then((data) => {
          applyLoadedForm(data);
          setStatus(data.status);
          setEditRequest(data.request);
        })
        .catch(() => undefined);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [locked, token]);

  const update = (key: keyof ProfileForm, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setInvalidFields((current) => {
      if (!current.has(key)) return current;
      const next = new Set(current);
      next.delete(key);
      return next;
    });
    setSuccess(null);
    setError(null);
  };

  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (JPG or PNG).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Please choose an image under 5 MB.");
      return;
    }

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read the image."));
        reader.readAsDataURL(file);
      });
      const resized = await resizeImage(dataUrl, 400);
      setForm((current) => ({ ...current, avatarUrl: resized }));
      setError(null);
      setSuccess(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not process that image.");
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setError(null);
    setSuccess(null);

    if (status?.isPlayer) {
      const checks: Array<{ key: string; value: string; label: string; elementId: string }> = [
        { key: "name", value: form.name, label: "Full name", elementId: "profile-name" },
        { key: "playerInitials", value: form.playerInitials, label: "Player initials", elementId: "profile-initials" },
        { key: "phone", value: form.phone, label: "Contact number", elementId: "profile-phone" },
        { key: "email", value: form.email, label: "Email", elementId: "profile-email" },
        { key: "dateOfBirth", value: form.dateOfBirth, label: "Date of birth", elementId: "profile-dob" },
        { key: "bloodGroup", value: form.bloodGroup, label: "Blood group", elementId: "profile-blood" },
        { key: "instagram", value: form.instagram, label: "Instagram ID", elementId: "profile-instagram" },
        { key: "emergencyContactName", value: form.emergencyContactName, label: "Emergency contact name", elementId: "profile-emergency-name" },
        { key: "emergencyContactNumber", value: form.emergencyContactNumber, label: "Emergency contact number", elementId: "profile-emergency-number" },
        { key: "playingStyle", value: form.playingStyle, label: "Playing style", elementId: "profile-style" },
        { key: "jerseyNumber", value: form.jerseyNumber, label: "Jersey number", elementId: "profile-jersey" },
        { key: "jerseyName", value: form.jerseyName, label: "Name on jersey", elementId: "profile-jersey-name" },
        { key: "sleeveType", value: form.sleeveType, label: "Sleeve type", elementId: "profile-sleeve" },
        {
          key: "tshirtSize",
          value: tshirtCustomMode ? tshirtCustomValue : form.tshirtSize,
          label: "T-shirt size",
          elementId: tshirtCustomMode ? "profile-tshirt-other" : "profile-tshirt",
        },
        {
          key: "trackPantSize",
          value: trackCustomMode ? trackCustomValue : form.trackPantSize,
          label: "Track pant size",
          elementId: trackCustomMode ? "profile-track-other" : "profile-track",
        },
      ];
      const missing = checks.filter((field) => !field.value.trim());
      if (missing.length > 0) {
        setInvalidFields(new Set(missing.map((field) => field.key)));
        setError(`Please fill the highlighted mandatory fields: ${missing.map((field) => field.label).join(", ")}.`);
        document.getElementById(missing[0].elementId)?.focus();
        return;
      }
      setInvalidFields(new Set());
    }

    setSaving(true);

    const clean = (value: string) => (value.trim() ? value.trim() : null);
    const payload: ProfileInput = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: clean(form.phone),
      alternativeNumber: clean(form.alternativeNumber),
      avatarUrl: form.avatarUrl || null,
      playerInitials: clean(form.playerInitials),
      dateOfBirth: clean(form.dateOfBirth),
      bloodGroup: clean(form.bloodGroup),
      instagram: clean(form.instagram),
      emergencyContactName: clean(form.emergencyContactName),
      emergencyContactNumber: clean(form.emergencyContactNumber),
      playingStyle: clean(form.playingStyle),
      jerseyNumber: clean(form.jerseyNumber),
      jerseyName: clean(form.jerseyName),
      sleeveType: clean(form.sleeveType),
      tshirtSize: clean(tshirtCustomMode ? tshirtCustomValue : form.tshirtSize),
      trackPantSize: clean(trackCustomMode ? trackCustomValue : form.trackPantSize),
    };

    try {
      const result = await api.updateProfile(token, payload);
      applyLoadedForm(result);
      setInvalidFields(new Set());
      setStatus(result.status);
      setEditRequest(result.request);
      await refresh();
      window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
      if (result.status.isPlayer) {
        setSavedOpen(true);
      } else {
        setSuccess("Profile updated successfully.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const sendEditRequest = async () => {
    if (!token) return;
    setRequesting(true);
    setRequestError(null);
    try {
      const request = await api.requestProfileEdit(token, requestMessage.trim() || undefined);
      setEditRequest(request);
      setRequestOpen(false);
      setRequestMessage("");
      setSuccess("Edit request sent to Super Admin.");
    } catch (caught) {
      setRequestError(caught instanceof Error ? caught.message : "Unable to send edit request.");
    } finally {
      setRequesting(false);
    }
  };

  const displayName = form.name || user?.name || "Your name";
  const displayInitials = form.playerInitials || initials(displayName);
  const requestStatusLabel =
    editRequest?.status === "approved"
      ? "Approved"
      : editRequest?.status === "rejected"
        ? "Rejected"
        : editRequest?.status === "pending"
          ? "Pending"
          : "No request";
  const requestStatusClass =
    editRequest?.status === "approved"
      ? "bg-accent text-ink"
      : editRequest?.status === "rejected"
        ? "bg-red-50 text-red-700"
        : "bg-surface-strong text-ink";

  return (
    <>
      <PageHero
        eyebrow="User dashboard"
        title="My Profile"
        description="Update your personal details, emergency contact and jersey kit specifications."
        breadcrumb={[{ label: "Home", to: "/" }, { label: "My Dashboard", to: "/dashboard" }, { label: "My Profile" }]}
      />
      <DashboardNav />

      <section className="bg-surface py-12 lg:py-16">
        <Container className="grid gap-6 lg:grid-cols-[1.55fr_1fr] lg:items-start">
          {loading ? (
            <div className="space-y-4">
              <SkeletonBlock className="h-96" />
            </div>
          ) : locked ? (
            <section className="space-y-5 rounded-2xl border border-line bg-white p-6 sm:p-8">
              <div className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-ink text-accent">
                  <Lock className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Profile submitted</p>
                  <h2 className="mt-1 font-display text-3xl font-bold leading-none text-ink">Your profile is locked</h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                    You can edit your profile only once. For another change, send an unlock request to Super Admin.
                  </p>
                </div>
              </div>

              {editRequest?.status === "pending" ? (
                <div className="rounded-xl border border-ink/20 bg-accent/25 p-4 text-sm text-ink">
                  <p className="font-semibold">Edit request pending</p>
                  <p className="mt-1 text-xs text-ink-soft">Your request has been sent. Please wait for Super Admin approval.</p>
                </div>
              ) : null}

              {editRequest?.status === "rejected" ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <p className="font-semibold">Last request was rejected</p>
                  <p className="mt-1 text-xs">{editRequest.adminNote || "You can send another request with more details."}</p>
                </div>
              ) : null}

              {success ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-ink/20 bg-accent/25 p-3 text-sm font-medium text-ink">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  {success}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => setViewOpen(true)} className={buttonStyles({ variant: "outline", size: "md" })}>
                  <Eye className="h-4 w-4" />
                  View Profile
                </button>
                <button
                  type="button"
                  onClick={() => setRequestOpen(true)}
                  disabled={editRequest?.status === "pending"}
                  className={buttonStyles({ size: "md", className: "px-5" })}
                >
                  <Send className="h-4 w-4" />
                  {editRequest?.status === "pending" ? "Request pending" : "Request another edit"}
                </button>
                <Link to="/contact" className={buttonStyles({ variant: "outline", size: "md" })}>
                  <MessageSquare className="h-4 w-4" />
                  Contact Super Admin
                </Link>
              </div>
            </section>
          ) : (
            <form className="space-y-6" noValidate onSubmit={handleSubmit}>
              <section className="rounded-2xl border border-line bg-white p-6 sm:p-8">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Profile settings</p>
                  <h2 className="mt-1 font-display text-3xl font-bold leading-none text-ink">Edit Profile</h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                    Update your personal details, emergency contacts and kit preferences.
                  </p>
                  <p className="mt-4 rounded-xl border border-ink/15 bg-accent/25 px-3.5 py-2.5 text-xs font-semibold text-ink">
                    All fields except profile photo are mandatory. Your profile can be edited only once after completion.
                  </p>
                  {error ? (
                    <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      {error}
                    </div>
                  ) : null}
                </div>

                <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center">
                  {form.avatarUrl ? (
                    <img
                      src={form.avatarUrl}
                      alt={displayName}
                      className="h-20 w-20 shrink-0 rounded-xl border border-line object-cover"
                    />
                  ) : (
                    <span className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-ink font-display text-2xl font-bold text-accent">
                      {initials(displayName)}
                    </span>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input ref={fileRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className={buttonStyles({ variant: "outline", size: "sm" })}
                    >
                      <Camera className="h-4 w-4" />
                      Upload New Photo
                    </button>
                    {form.avatarUrl ? (
                      <button
                        type="button"
                        onClick={() => update("avatarUrl", "")}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove photo
                      </button>
                    ) : null}
                  </div>
                  <p className="text-[11px] leading-relaxed text-ink-soft sm:ml-auto">
                    Optional — JPG or PNG, max 5 MB
                  </p>
                </div>

                <div className="mt-8">
                  <h3 className="font-display text-xl font-bold text-ink">Personal Information</h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <FieldLabel htmlFor="profile-name">Full Name</FieldLabel>
                      <input
                        id="profile-name"
                        aria-invalid={invalidFields.has("name")}
                        required
                        value={form.name}
                        onChange={(event) => update("name", event.target.value)}
                        placeholder="Your full name"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-initials">Player Initials</FieldLabel>
                      <input
                        id="profile-initials"
                        aria-invalid={invalidFields.has("playerInitials")}
                        value={form.playerInitials}
                        onChange={(event) => update("playerInitials", event.target.value.toUpperCase())}
                        placeholder="e.g. RD18"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-phone">Contact No. (CricHeroes Regis. No.)</FieldLabel>
                      <input
                        id="profile-phone"
                        aria-invalid={invalidFields.has("phone")}
                        type="tel"
                        value={form.phone}
                        onChange={(event) => update("phone", event.target.value)}
                        placeholder="+91 98765 43210"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-alternative" required={false}>Alternative Number</FieldLabel>
                      <input
                        id="profile-alternative"
                        type="tel"
                        maxLength={40}
                        value={form.alternativeNumber}
                        onChange={(event) => update("alternativeNumber", event.target.value)}
                        placeholder="+91 98765 43210"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-email">Email</FieldLabel>
                      <input
                        id="profile-email"
                        aria-invalid={invalidFields.has("email")}
                        type="email"
                        required
                        value={form.email}
                        onChange={(event) => update("email", event.target.value)}
                        placeholder="you@example.com"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-dob">Date of Birth</FieldLabel>
                      <input
                        id="profile-dob"
                        aria-invalid={invalidFields.has("dateOfBirth")}
                        type="date"
                        value={form.dateOfBirth}
                        onChange={(event) => update("dateOfBirth", event.target.value)}
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-blood">Blood Group</FieldLabel>
                      <select
                        id="profile-blood"
                        aria-invalid={invalidFields.has("bloodGroup")}
                        value={form.bloodGroup}
                        onChange={(event) => update("bloodGroup", event.target.value)}
                        className={fieldClass}
                      >
                        <option value="">Select blood group</option>
                        {bloodGroups.map((group) => (
                          <option key={group} value={group}>
                            {group}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <FieldLabel htmlFor="profile-instagram">Instagram ID</FieldLabel>
                      <input
                        id="profile-instagram"
                        aria-invalid={invalidFields.has("instagram")}
                        value={form.instagram}
                        onChange={(event) => update("instagram", event.target.value)}
                        placeholder="@username"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-emergency-name">Emergency Contact Name</FieldLabel>
                      <input
                        id="profile-emergency-name"
                        aria-invalid={invalidFields.has("emergencyContactName")}
                        value={form.emergencyContactName}
                        onChange={(event) => update("emergencyContactName", event.target.value)}
                        placeholder="Contact name"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-emergency-number">Emergency Contact Number</FieldLabel>
                      <input
                        id="profile-emergency-number"
                        aria-invalid={invalidFields.has("emergencyContactNumber")}
                        type="tel"
                        value={form.emergencyContactNumber}
                        onChange={(event) => update("emergencyContactNumber", event.target.value)}
                        placeholder="+91 98765 43210"
                        className={fieldClass}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-8">
                  <h3 className="font-display text-xl font-bold text-ink">Cricket &amp; Kit Details</h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <FieldLabel htmlFor="profile-style">Playing Style</FieldLabel>
                      <select
                        id="profile-style"
                        aria-invalid={invalidFields.has("playingStyle")}
                        value={form.playingStyle}
                        onChange={(event) => update("playingStyle", event.target.value)}
                        className={fieldClass}
                      >
                        <option value="">Select playing style</option>
                        {playingStyles.map((style) => (
                          <option key={style} value={style}>
                            {style}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-jersey">Jersey Number</FieldLabel>
                      <input
                        id="profile-jersey"
                        aria-invalid={invalidFields.has("jerseyNumber")}
                        value={form.jerseyNumber}
                        onChange={(event) => update("jerseyNumber", event.target.value)}
                        placeholder="45"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-jersey-name">Name on Jersey</FieldLabel>
                      <input
                        id="profile-jersey-name"
                        aria-invalid={invalidFields.has("jerseyName")}
                        value={form.jerseyName}
                        onChange={(event) => update("jerseyName", event.target.value)}
                        placeholder="Name on jersey"
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-sleeve">Sleeve Type</FieldLabel>
                      <select
                        id="profile-sleeve"
                        aria-invalid={invalidFields.has("sleeveType")}
                        value={form.sleeveType}
                        onChange={(event) => update("sleeveType", event.target.value)}
                        className={fieldClass}
                      >
                        <option value="">Select sleeve type</option>
                        {sleeveTypes.map((sleeve) => (
                          <option key={sleeve} value={sleeve}>
                            {sleeve}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-tshirt">T-Shirt Size</FieldLabel>
                      <select
                        id="profile-tshirt"
                        aria-invalid={invalidFields.has("tshirtSize")}
                        value={tshirtCustomMode ? OTHER_SIZE : tshirtSizes.includes(form.tshirtSize) ? form.tshirtSize : ""}
                        onChange={(event) => {
                          const value = event.target.value;
                          if (value === OTHER_SIZE) {
                            setTshirtCustomMode(true);
                            update("tshirtSize", tshirtCustomValue);
                          } else {
                            setTshirtCustomMode(false);
                            setTshirtCustomValue("");
                            update("tshirtSize", value);
                          }
                        }}
                        className={fieldClass}
                      >
                        <option value="">Select t-shirt size</option>
                        {tshirtSizes.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                        <option value={OTHER_SIZE}>Other (enter size manually)</option>
                      </select>
                      {tshirtCustomMode ? (
                        <input
                          id="profile-tshirt-other"
                          aria-label="Enter t-shirt size manually"
                          aria-invalid={invalidFields.has("tshirtSize")}
                          maxLength={20}
                          value={tshirtCustomValue}
                          onChange={(event) => {
                            setTshirtCustomValue(event.target.value);
                            update("tshirtSize", event.target.value);
                          }}
                          placeholder="Enter your t-shirt size (e.g. 3XL)"
                          className={cn(fieldClass, "mt-2")}
                        />
                      ) : null}
                    </div>
                    <div>
                      <FieldLabel htmlFor="profile-track">Track Pant Size</FieldLabel>
                      <select
                        id="profile-track"
                        aria-invalid={invalidFields.has("trackPantSize")}
                        value={trackCustomMode ? OTHER_SIZE : trackPantSizes.includes(form.trackPantSize) ? form.trackPantSize : ""}
                        onChange={(event) => {
                          const value = event.target.value;
                          if (value === OTHER_SIZE) {
                            setTrackCustomMode(true);
                            update("trackPantSize", trackCustomValue);
                          } else {
                            setTrackCustomMode(false);
                            setTrackCustomValue("");
                            update("trackPantSize", value);
                          }
                        }}
                        className={fieldClass}
                      >
                        <option value="">Select track pant size</option>
                        {trackPantSizes.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                        <option value={OTHER_SIZE}>Other (enter size manually)</option>
                      </select>
                      {trackCustomMode ? (
                        <input
                          id="profile-track-other"
                          aria-label="Enter track pant size manually"
                          aria-invalid={invalidFields.has("trackPantSize")}
                          maxLength={20}
                          value={trackCustomValue}
                          onChange={(event) => {
                            setTrackCustomValue(event.target.value);
                            update("trackPantSize", event.target.value);
                          }}
                          placeholder="Enter your track pant size (e.g. 40)"
                          className={cn(fieldClass, "mt-2")}
                        />
                      ) : null}
                    </div>
                  </div>
                </div>

                {success ? (
                  <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-ink/20 bg-accent/25 p-3 text-sm font-medium text-ink">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    {success}
                  </div>
                ) : null}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                  <p className="text-xs text-ink-soft">Your verified details appear on your player ID card.</p>
                  <button type="submit" disabled={saving} className={buttonStyles({ size: "md" })}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {saving ? "Saving…" : "Save Settings"}
                  </button>
                </div>
              </section>
            </form>
          )}

          <aside className="space-y-5 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-line bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-ink">Preview</h2>
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink">
                  Live
                </span>
              </div>
              <div className="mt-4 overflow-hidden rounded-2xl bg-ink p-5 text-white">
                <div className="flex items-center gap-4">
                  {form.avatarUrl ? (
                    <img
                      src={form.avatarUrl}
                      alt={displayName}
                      className="h-16 w-16 rounded-xl border border-white/15 object-cover"
                    />
                  ) : (
                    <span className="grid h-16 w-16 place-items-center rounded-xl bg-accent font-display text-xl font-bold text-ink">
                      {initials(displayName)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-display text-2xl font-bold leading-none text-white">{displayName}</p>
                    <p className="mt-1 text-xs font-bold uppercase tracking-wider text-accent">{displayInitials}</p>
                    <p className="mt-1 truncate text-xs text-white/60">
                      {form.playingStyle || "Player"} {form.jerseyNumber ? `· #${form.jerseyNumber}` : ""}
                    </p>
                  </div>
                </div>
                <dl className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-white/45">Role</dt>
                    <dd className="text-right text-white/85">{user ? user.roles.map(roleLabel).join(", ") : "Player"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-white/45">Email</dt>
                    <dd className="truncate text-right text-white/85">{form.email || "Not added"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-white/45">Phone</dt>
                    <dd className="text-right text-white/85">{form.phone || "Not added"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-white/45">Blood group</dt>
                    <dd className="text-right text-white/85">{form.bloodGroup || "Not added"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-white/45">Team</dt>
                    <dd className="truncate text-right text-white/85">{joinedTeam ?? "Not assigned"}</dd>
                  </div>
                </dl>
              </div>
              <Link
                to="/dashboard/id-card"
                className={buttonStyles({ variant: "outline", size: "sm", className: "mt-4 w-full justify-center" })}
              >
                <CreditCard className="h-4 w-4" />
                View my ID card
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="rounded-2xl border border-line bg-white p-5 sm:p-6">
              <h3 className="font-display text-xl font-bold text-ink">Profile tips</h3>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-soft">
                <li>Use a clear headshot for your match-day ID card.</li>
                <li>Player initials + jersey number make it easy to spot you on the field and at check-in.</li>
                <li>Keep your emergency contact current for venue safety checks.</li>
                <li>Accurate kit sizes ensure your league uniform fits properly.</li>
              </ul>
            </div>
          </aside>
        </Container>
      </section>

      {viewOpen ? (
        <div className="fixed inset-0 z-[96] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm">
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-white p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Submitted profile</p>
                <h2 className="mt-1 font-display text-3xl font-bold leading-none text-ink">Your Profile</h2>
                <p className="mt-1.5 text-xs text-ink-soft">Official details locked for tournament participation.</p>
              </div>
              <button
                type="button"
                onClick={() => setViewOpen(false)}
                aria-label="Close profile view"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-ink-soft transition hover:bg-surface hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex items-center gap-4 rounded-2xl bg-ink p-4 text-white">
              {form.avatarUrl ? (
                <img src={form.avatarUrl} alt={displayName} className="h-20 w-20 shrink-0 rounded-xl border border-white/15 object-cover" />
              ) : (
                <span className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-accent font-display text-2xl font-bold text-ink">
                  {initials(displayName)}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-display text-2xl font-bold text-white">{displayName}</p>
                <p className="mt-0.5 text-xs font-bold uppercase tracking-wider text-accent">{displayInitials}</p>
                <p className="mt-1 text-xs text-white/65">
                  {[form.playingStyle || "Player", form.jerseyNumber ? `Jersey #${form.jerseyNumber}` : ""].filter(Boolean).join(" · ")}
                </p>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  <Lock className="h-3 w-3 text-accent" />
                  Locked
                </span>
              </div>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <section className="rounded-2xl border border-line p-4">
                <h3 className="font-display text-lg font-bold text-ink">Personal information</h3>
                <dl className="mt-2">
                  <InfoRow label="Full name" value={form.name} />
                  <InfoRow label="Email" value={form.email} />
                  <InfoRow label="CricHeroes Regis. No." value={form.phone} />
                  <InfoRow label="Alternative number" value={form.alternativeNumber} />
                  <InfoRow label="Date of birth" value={form.dateOfBirth ? formatDate(form.dateOfBirth) : null} />
                  <InfoRow label="Blood group" value={form.bloodGroup} />
                  <InfoRow label="Instagram ID" value={form.instagram} />
                  <InfoRow label="Emergency contact" value={form.emergencyContactName} />
                  <InfoRow label="Emergency number" value={form.emergencyContactNumber} />
                </dl>
              </section>

              <section className="rounded-2xl border border-line p-4">
                <h3 className="font-display text-lg font-bold text-ink">Cricket &amp; kit details</h3>
                <dl className="mt-2">
                  <InfoRow label="Joined team" value={joinedTeam} />
                  <InfoRow label="Playing style" value={form.playingStyle} />
                  <InfoRow label="Jersey number" value={form.jerseyNumber} />
                  <InfoRow label="Name on jersey" value={form.jerseyName} />
                  <InfoRow label="Sleeve type" value={form.sleeveType} />
                  <InfoRow label="T-shirt size" value={form.tshirtSize} />
                  <InfoRow label="Track pant size" value={form.trackPantSize} />
                </dl>
              </section>
            </div>

            <section className="mt-5 rounded-2xl border border-line p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-ink">Profile edit request</h3>
                <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider", requestStatusClass)}>
                  {requestStatusLabel}
                </span>
              </div>
              {editRequest ? (
                <>
                  <p className="mt-2 text-xs text-ink-soft">Requested {formatDateTime(editRequest.requestedAt)}</p>
                  <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-xs text-ink">
                    {editRequest.message || "No reason provided."}
                  </p>
                  {editRequest.adminNote ? (
                    <p className="mt-2 text-xs text-ink-soft">Super Admin note: {editRequest.adminNote}</p>
                  ) : null}
                </>
              ) : (
                <p className="mt-2 text-xs text-ink-soft">No edit request sent yet.</p>
              )}
            </section>
          </div>
        </div>
      ) : null}

      {savedOpen ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 text-center sm:p-8">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-xl bg-ink text-accent">
              <Lock className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold leading-none text-ink">Profile saved</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              Your profile is complete and has been submitted. You can edit it only once. For any further change, request an unlock from Super Admin.
            </p>
            <button type="button" onClick={() => setSavedOpen(false)} className={buttonStyles({ size: "md", className: "mt-6 w-full justify-center" })}>
              <CheckCircle2 className="h-4 w-4" />
              Okay, got it
            </button>
          </div>
        </div>
      ) : null}

      {requestOpen ? (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm">
          <form
            className="w-full max-w-md rounded-2xl border border-line bg-white p-6"
            onSubmit={(event) => {
              event.preventDefault();
              void sendEditRequest();
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-soft">Super Admin request</p>
                <h2 className="mt-1 font-display text-2xl font-bold text-ink">Request another edit</h2>
              </div>
              <button
                type="button"
                onClick={() => setRequestOpen(false)}
                aria-label="Close request"
                className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink-soft hover:bg-surface hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Explain what you need to update. Super Admin will review and unlock your profile.
            </p>
            <textarea
              value={requestMessage}
              onChange={(event) => setRequestMessage(event.target.value)}
              rows={4}
              placeholder="Reason for another profile edit..."
              className="mt-4 w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-ink focus:bg-white"
            />
            {requestError ? (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {requestError}
              </div>
            ) : null}
            <div className="mt-5 flex items-center justify-end gap-3">
              <button type="button" onClick={() => setRequestOpen(false)} className={buttonStyles({ variant: "outline", size: "md" })}>
                <X className="h-4 w-4" />
                Cancel
              </button>
              <button type="submit" disabled={requesting} className={buttonStyles({ size: "md" })}>
                {requesting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Send request
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
