"use client";

import CoursesView from "@/features/parent/components/views/CoursesView";
import TeachersView from "@/features/parent/components/views/TeachersView";

/** "Favourites" tab of Find a course: saved courses, then saved teachers. */
export default function FavouritesView() {
  return (
    <div className="flex flex-col gap-8">
      <section>
        <h2 className="mt-5 font-heading text-lg font-semibold text-pd-ink">Courses</h2>
        <CoursesView favouritesOnly />
      </section>
      <section>
        <h2 className="font-heading text-lg font-semibold text-pd-ink">Teachers</h2>
        <TeachersView favouritesOnly />
      </section>
    </div>
  );
}
