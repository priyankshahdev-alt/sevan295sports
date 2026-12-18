type ProfileUserFields = {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
};

type ProfileDetails = {
  playerInitials?: string | null;
  dateOfBirth?: string | null;
  bloodGroup?: string | null;
  instagram?: string | null;
  emergencyContactName?: string | null;
  emergencyContactNumber?: string | null;
  alternativeNumber?: string | null;
  playingStyle?: string | null;
  jerseyNumber?: string | null;
  jerseyName?: string | null;
  sleeveType?: string | null;
  tshirtSize?: string | null;
  trackPantSize?: string | null;
};

export type MissingProfileField = {
  key: string;
  label: string;
};

const profileFieldDefinitions: Array<{ key: keyof ProfileDetails; label: string }> = [
  { key: "playerInitials", label: "Player initials" },
  { key: "dateOfBirth", label: "Date of birth" },
  { key: "bloodGroup", label: "Blood group" },
  { key: "instagram", label: "Instagram ID" },
  { key: "emergencyContactName", label: "Emergency contact name" },
  { key: "emergencyContactNumber", label: "Emergency contact number" },
  { key: "playingStyle", label: "Playing style" },
  { key: "jerseyNumber", label: "Jersey number" },
  { key: "jerseyName", label: "Name on jersey" },
  { key: "sleeveType", label: "Sleeve type" },
  { key: "tshirtSize", label: "T-shirt size" },
  { key: "trackPantSize", label: "Track pant size" },
];

export const PROFILE_PHOTO_REQUIRED = false;

export function isPlayerAccount(roles: string[] | null | undefined) {
  return Boolean(roles?.includes("player"));
}

export function missingProfileFields(
  user: ProfileUserFields | null | undefined,
  profile: ProfileDetails | null | undefined,
  includePhoto = PROFILE_PHOTO_REQUIRED,
): MissingProfileField[] {
  const missing: MissingProfileField[] = [];
  if (!user?.name?.trim()) missing.push({ key: "name", label: "Full name" });
  if (!user?.email?.trim()) missing.push({ key: "email", label: "Email" });
  if (!user?.phone?.trim()) missing.push({ key: "phone", label: "Contact number" });
  if (includePhoto && !user?.avatarUrl) missing.push({ key: "avatarUrl", label: "Profile photo" });
  for (const field of profileFieldDefinitions) {
    const value = profile?.[field.key];
    if (typeof value !== "string" || !value.trim()) {
      missing.push({ key: field.key, label: field.label });
    }
  }
  return missing;
}

export function profileStatus(
  roles: string[] | null | undefined,
  user: ProfileUserFields | null | undefined,
  profile: (ProfileDetails & { profileEditUsed?: boolean | null; profileCompletedAt?: string | null }) | null | undefined,
) {
  const isPlayer = isPlayerAccount(roles);
  const missing = missingProfileFields(user, profile);
  const editUsed = Boolean(profile?.profileEditUsed);
  return {
    isPlayer,
    completed: missing.length === 0,
    canEdit: !isPlayer || !editUsed,
    editUsed,
    completedAt: profile?.profileCompletedAt ?? null,
    missingFields: missing,
  };
}
