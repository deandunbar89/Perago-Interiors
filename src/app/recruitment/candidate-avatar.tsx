/** Round profile photo, or the candidate's initials when there's no photo. */
export default function CandidateAvatar({
  name,
  photoUrl,
  size = 28,
}: {
  name: string;
  photoUrl: string | null;
  size?: number;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photoUrl}
      alt={name}
      width={size}
      height={size}
      className="shrink-0 rounded-full border border-slate-200 object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-slate-100 font-medium text-slate-500"
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36) }}
    >
      {initials}
    </span>
  );
}

/** URL for a candidate's photo; the stored name busts the browser cache when the photo changes. */
export function candidatePhotoUrl(c: { id: string; photoStoredName: string | null }) {
  return c.photoStoredName ? `/api/recruitment-photo/${c.id}?v=${c.photoStoredName.slice(0, 8)}` : null;
}
