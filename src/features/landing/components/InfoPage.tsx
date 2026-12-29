import type { ReactNode } from "react";

import LandingFooter from "./LandingFooter";
import LandingHeader from "./LandingHeader";
import "../styles/landing.css";

/** Frame for the plain public pages ("/about", "/contact", "/help"). Server-rendered. */
export default function InfoPage({
  title,
  lede,
  children,
}: {
  title: string;
  lede: string;
  children: ReactNode;
}) {
  return (
    <div className="lh">
      <a className="skip" href="#main">
        Skip to content
      </a>

      <LandingHeader />

      <main id="main">
        <section className="pagehead">
          <div className="wrap">
            <h1>{title}</h1>
            <p className="lede">{lede}</p>
          </div>
        </section>

        <section className="info">
          <div className="wrap">{children}</div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
