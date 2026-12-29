import type { Metadata } from "next";
import Link from "next/link";

import InfoPage from "@/features/landing/components/InfoPage";
import { getSiteUrl } from "@/lib/siteUrl";

const TITLE = "About us | Learniee";
const DESCRIPTION = "Learniee is a live online tuition platform for children aged 3 to 18, run by Urja Talents from Mumbai.";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", siteName: "Learniee", url: "/about" },
};

export default function Page() {
  return (
    <InfoPage title="About us" lede="Live online classes for children aged 3 to 18.">
      <div>
        <h2>Who we are</h2>
        <p>
          Learniee is a product of Urja Talents, based in Mumbai. Parents use it to find a
          teacher, book classes and keep track of how their child is doing.
        </p>
        <p>
          Classes are live, either one-to-one or in a small group. They cover school subjects,
          exam preparation and hobbies.
        </p>
      </div>

      <div>
        <h2>How we look after your child&apos;s classes</h2>
        <ul>
          <li>Every teacher and every course is reviewed by our team before parents can see it.</li>
          <li>You can try a teacher in a demo class first. Each parent account gets two free demos.</li>
          <li>If a teacher misses a class, we arrange a make-up.</li>
          <li>After each class you have 48 hours to report a problem.</li>
        </ul>
      </div>

      <p>
        <Link href="/courses">Browse classes</Link> or <Link href="/contact">contact us</Link>.
      </p>
    </InfoPage>
  );
}
