export const STAFF_ROLES = ["super_admin", "tournament_admin"] as const;

const roleNames: Record<string, string> = {
  super_admin: "Super Admin",
  tournament_admin: "Tournament Admin",
  team_manager: "Team Manager",
  player: "Player",
  fan: "Fan",
};

export function roleLabel(key: string): string {
  return roleNames[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function isStaffRole(key: string): boolean {
  return (STAFF_ROLES as readonly string[]).includes(key);
}

export function isStaff(user: { roles: string[] } | null | undefined): boolean {
  return Boolean(user?.roles.some((role) => isStaffRole(role)));
}

export function isSuperAdmin(user: { roles: string[] } | null | undefined): boolean {
  return Boolean(user?.roles.includes("super_admin"));
}

export function initials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "S"
  );
}

function parseDate(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T00:00:00`);
  return new Date(value);
}

export function formatDate(value?: string | null): string {
  if (!value) return "TBA";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}

export function formatDateRange(start?: string | null, end?: string | null): string {
  if (!start && !end) return "Dates TBA";
  if (start && end) return `${formatDate(start)} – ${formatDate(end)}`;
  return formatDate(start ?? end);
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "TBA";
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function titleCase(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

const RAW_IMAGE_NAME_PATTERN =
  /^(whatsapp\s*(image|video)|img[_\-\s]?\d|image[_\-\s]?\d|photo[_\-\s]?\d|screenshot|pxl[_\-\s]?\d|dsc[_\-\s]?\d|vid[_\-\s]?\d|received[_\-\s]?\d)/i;

export function galleryImageTitle(name: string | null | undefined, fallback = "ACTICOS Moment"): string {
  const cleaned = (name ?? "")
    .trim()
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/_+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (
    !cleaned ||
    RAW_IMAGE_NAME_PATTERN.test(cleaned) ||
    /^[a-f0-9]{16,}$/i.test(cleaned) ||
    /^[a-f0-9-]{20,}$/i.test(cleaned)
  ) {
    return fallback;
  }

  return cleaned;
}

export function safeYoutubeUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!["youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function profileCompletion(user: {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
}): number {
  let score = 0;
  if (user.name) score += 30;
  if (user.email) score += 30;
  if (user.phone) score += 20;
  if (user.avatarUrl) score += 20;
  return score;
}
