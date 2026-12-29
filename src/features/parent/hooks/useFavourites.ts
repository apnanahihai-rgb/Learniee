"use client";

import { useSyncExternalStore } from "react";

type Kind = "course" | "teacher";

interface State {
  courseIds: string[];
  teacherIds: string[];
  loading: boolean;
  error: string;
}

/** One shared store, so every heart on a page stays in step. */
const EMPTY: State = { courseIds: [], teacherIds: [], loading: true, error: "" };
let state: State = EMPTY;
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

async function load() {
  try {
    const res = await fetch("/api/parent/favourites");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    set({ courseIds: data.courseIds, teacherIds: data.teacherIds, loading: false, error: "" });
  } catch {
    set({ loading: false, error: "Couldn't load your favourites." });
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) void load();

  return () => {
    listeners.delete(listener);
    // Forget the list once nothing shows it (it is reloaded next time).
    if (listeners.size === 0) state = EMPTY;
  };
}

const keyOf = (kind: Kind) => (kind === "course" ? "courseIds" : "teacherIds");

function apply(kind: Kind, id: string, favourite: boolean) {
  const key = keyOf(kind);
  const others = state[key].filter((value) => value !== id);
  set({ [key]: favourite ? [...others, id] : others });
}

async function toggle(kind: Kind, id: string) {
  const favourite = !state[keyOf(kind)].includes(id);
  apply(kind, id, favourite); // show it at once, undo if the save fails
  set({ error: "" });

  try {
    const res = await fetch("/api/parent/favourites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, id, favourite }),
    });
    if (!res.ok) throw new Error();
  } catch {
    apply(kind, id, !favourite);
    set({ error: "Couldn't update your favourites. Try again." });
  }
}

export function useFavourites() {
  const snapshot = useSyncExternalStore(subscribe, () => state, () => EMPTY);

  return { ...snapshot, toggle };
}
