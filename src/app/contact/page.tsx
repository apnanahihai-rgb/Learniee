import type { Metadata } from "next";
import Link from "next/link";

import InfoPage from "@/features/landing/components/InfoPage";
import { LEGAL_CONTACT } from "@/features/landing/legal/contact";
import { COMPANY_INFO } from "@/lib/companyInfo";
import { getSiteUrl } from "@/lib/siteUrl";

const TITLE = "Contact us | Learniee";
const DESCRIPTION = "Email, WhatsApp or call the Learniee team.";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/contact" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website", siteName: "Learniee", url: "/contact" },
};

const digits = (value: string) => value.replace(/\D/g, "");

export default function Page() {
  const address = COMPANY_INFO.addressLines.join(", ") || LEGAL_CONTACT.location;

  return (
    <InfoPage title="Contact us" lede="Write or call, whichever is easier for you.">
      <dl className="contacts">
        <div>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${LEGAL_CONTACT.email}`}>{LEGAL_CONTACT.email}</a>
          </dd>
        </div>
        <div>
          <dt>WhatsApp</dt>
          <dd>
            <a href={`https://wa.me/${digits(LEGAL_CONTACT.whatsapp)}`}>{LEGAL_CONTACT.whatsapp}</a>
          </dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd>
            <a href={`tel:+${digits(LEGAL_CONTACT.phone)}`}>{LEGAL_CONTACT.phone}</a>
          </dd>
        </div>
        <div>
          <dt>Address</dt>
          <dd>
            {LEGAL_CONTACT.entity}, {address}
          </dd>
        </div>
      </dl>

      <div>
        <h2>Already have an account?</h2>
        <p>
          Raise a complaint from inside your account so we can see which class or payment you
          mean: <Link href="/parent/complain">for parents</Link> or{" "}
          <Link href="/teacher/complain">for teachers</Link>.
        </p>
        <p>
          Common questions are answered in the <Link href="/help">help centre</Link>.
        </p>
      </div>
    </InfoPage>
  );
}
