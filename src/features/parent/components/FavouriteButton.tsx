"use client";

import { Heart } from "lucide-react";

import { useFavourites } from "@/features/parent/hooks/useFavourites";

interface Props {
  kind: "course" | "teacher";
  id: string;
  /** Text next to the heart (detail pages). Cards show the heart alone. */
  label?: string;
  className?: string;
}

/** Heart toggle that saves a course or teacher to the parent's favourites. */
export default function FavouriteButton({ kind, id, label, className = "" }: Props) {
  const { courseIds, teacherIds, loading, toggle } = useFavourites();
  const on = (kind === "course" ? courseIds : teacherIds).includes(id);
  const action = on ? `Remove ${kind} from favourites` : `Add ${kind} to favourites`;

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={action}
      title={action}
      disabled={loading}
      onClick={() => void toggle(kind, id)}
      className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full border border-pd-line bg-white text-[13px] font-semibold text-pd-ink2 transition-colors hover:border-pd-line2 disabled:opacity-50 ${label ? "px-3.5" : "w-9"} ${className}`}
    >
      <Heart size={17} aria-hidden="true" className={on ? "fill-rose-500 text-rose-500" : ""} />
      {label}
    </button>
  );
}
