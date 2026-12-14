import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { connection } from "next/server";
import { db, C } from "@/lib/db";
import { date, money } from "@/lib/format";
import { DetailSkeleton } from "@/components/Skeletons";

export const metadata: Metadata = { title: "Booking request received", robots: { index: false } };

export default function Confirmation({ params }: PageProps<"/book/confirmation/[ref]">) {
  return <Suspense fallback={<DetailSkeleton />}><Body params={params} /></Suspense>;
}

async function Body({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params;
  await connection();
  if (!/^PT-[A-F0-9]{8}$/.test(ref)) notFound();
  // Only non-personal fields are read for this page.
  const b = await (await db()).collection(C.bookings).findOne(
    { ref },
    { projection: { ref: 1, trekName: 1, departureDate: 1, preferredDate: 1, travellers: 1, addOns: 1, total: 1, currency: 1, status: 1, createdAt: 1 } },
  );
  if (!b) notFound();
  return (
    <main className="confirm-page wrap">
      <div className="confirm-shell">
        <header className="confirm-header">
          <span className="confirm-badge">Request Received</span>
          <h1 className="display">Booking request received</h1>
          <p className="confirm-lede">
            Thank you. Your request is saved. Our expedition team will review guide availability,
            permit slots, and reach out by email to confirm dates and arrange payment.
          </p>
        </header>

        <article className="confirm-card" aria-label="Booking Request Summary">
          <div className="confirm-card__head">
            <div className="confirm-ref-group">
              <span className="confirm-ref-label">Booking Reference</span>
              <p className="confirm-ref-val">{b.ref}</p>
            </div>
            <span className="confirm-status-tag">Pending Confirmation</span>
          </div>

          <dl className="confirm-card__body">
            <div className="confirm-item">
              <dt>Trek</dt>
              <dd>{b.trekName}</dd>
            </div>
            <div className="confirm-item">
              <dt>Start Date</dt>
              <dd>{b.departureDate ? date(b.departureDate) : `Preferred ${date(b.preferredDate)}`}</dd>
            </div>
            <div className="confirm-item">
              <dt>Travellers</dt>
              <dd>{b.travellers} {b.travellers === 1 ? "person" : "people"}</dd>
            </div>
            <div className="confirm-item">
              <dt>Estimated Total</dt>
              <dd>
                {money(b.total, b.currency)}
                <small>
                  {b.addOns?.length
                    ? `Includes ${b.addOns.map((a: { name: string }) => a.name).join(", ")}`
                    : "Base trek package"}
                </small>
              </dd>
            </div>
          </dl>

          <aside className="confirm-timeline">
            <h2 className="confirm-timeline__title">What happens next</h2>
            <ol className="confirm-steps">
              <li className="confirm-step">
                <span className="confirm-step__num">01 · Done</span>
                <strong>Request Saved</strong>
                <span>Your booking parameters and reference are recorded.</span>
              </li>
              <li className="confirm-step">
                <span className="confirm-step__num" style={{ color: "var(--warn)" }}>02 · In Review</span>
                <strong>Availability Check</strong>
                <span>Team verifies guide rosters and tea-house permits.</span>
              </li>
              <li className="confirm-step">
                <span className="confirm-step__num" style={{ color: "var(--sc-ink-soft)" }}>03 · Next</span>
                <strong>Confirmation & Payment</strong>
                <span>You will receive an email invoice to confirm the trip.</span>
              </li>
            </ol>
          </aside>
        </article>

        <div className="confirm-actions">
          <Link className="btn btn--small" href="/treks">Browse more treks</Link>
          <Link className="btn btn--ghost btn--small" href="/">Return home</Link>
        </div>
      </div>
    </main>
  );
}
