import type { Metadata } from "next";
import Link from "next/link";

import InfoPage from "@/features/landing/components/InfoPage";
import { getSiteUrl } from "@/lib/siteUrl";

const TITLE = "Help centre | Learniee";
const DESCRIPTION = "Answers about demos, booking, classes, payments, refunds and teaching on Learniee.";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/help" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", siteName: "Learniee", url: "/help" },
};

// Keep these answers in step with /terms, /refunds and SESSION_POLICY.
const GROUPS: { title: string; items: { q: string; a: string }[] }[] = [
  {
    title: "Getting started",
    items: [
      { q: "How do I sign up?", a: "Create a parent account with your email and phone number, then add your child's details." },
      { q: "How do demo classes work?", a: "Every parent account gets two free demos. After that a demo costs ₹100, or you can buy demo coupons in bulk." },
      { q: "How do I enrol in a course?", a: "Choose a course, pick your class days, time and start date, and pay. Monthly plans need at least 4 classes and weekly plans at least 1. Classes start once the teacher and Learniee approve." },
    ],
  },
  {
    title: "Classes",
    items: [
      { q: "How do I join a class?", a: "Open My Classes and tap Join. The button opens 10 minutes before the class starts." },
      { q: "Can I change the time of a class?", a: "Yes. Ask to reschedule at least 4 hours before it starts. Each class can be rescheduled up to 2 times." },
      { q: "What if I cancel a class?", a: "A class cancelled less than 4 hours before it starts counts as taken. One cancelled earlier does not count, but it is not made up or refunded on its own, so reschedule it if you want to keep it." },
      { q: "What if the teacher misses a class?", a: "We schedule a make-up and let you know." },
      { q: "Something went wrong in a class. What do I do?", a: "Use Report a problem within 48 hours of the class. Our team reviews it." },
    ],
  },
  {
    title: "Payments and refunds",
    items: [
      { q: "What do I pay on top of the class fee?", a: "18% GST. UPI payments above ₹2,000 have a transaction charge, and payments from outside India have a surcharge. You see the total before you pay." },
      { q: "How do I renew?", a: "Renewal opens 7 days before your current month or week ends." },
      { q: "When do I get money back?", a: "If an enrollment is rejected by the teacher, not approved in time, or you decline a change to it, the full amount goes to your Wallet. For anything else, send a refund request from Payments. An admin decides it and pays approved refunds by bank transfer." },
    ],
  },
  {
    title: "Teachers",
    items: [
      { q: "How do I become a teacher?", a: "Sign up as a teacher and complete your profile with your documents. You can create courses once our team approves you." },
      { q: "Who sets the price?", a: "You set the price per class for your own courses. Each course is reviewed before it goes live." },
    ],
  },
];

export default function Page() {
  return (
    <InfoPage title="Help centre" lede="Answers to the questions we get most.">
      {GROUPS.map((group) => (
        <div key={group.title} className="faq">
          <h2>{group.title}</h2>
          {group.items.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      ))}

      <p>
        Read the full <Link href="/refunds">refund policy</Link>, or{" "}
        <Link href="/contact">contact us</Link> if your question isn&apos;t here.
      </p>
    </InfoPage>
  );
}
