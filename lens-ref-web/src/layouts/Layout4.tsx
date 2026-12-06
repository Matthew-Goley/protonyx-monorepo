import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import {
  appSignupUrl,
  BRAND,
  COPY,
  HERO,
  HERO_ACCENTS,
  LEGAL_PAGES,
  REFERRAL_MILESTONES,
} from "../content";
import { type AccountFlow } from "../hooks/useAccountFlow";
import { useAccount } from "../hooks/accountContext";
import { BtnLink } from "../components/buttons";
import SignalReadout from "../readouts/SignalReadout";
import lensArcDark from "../../assets/lens-arc/lens-arc-dark.png";
import vectorDemo from "../../assets/video/1vector_demo.mp4";

const gradient = `linear-gradient(135deg, ${BRAND.gradientFrom}, ${BRAND.gradientTo})`;

// Shown under the VerifiedBox once signed in: how much Pro time this email
// earned, and that it is being redeemed in the app right now. This is the
// launched-product framing: the program's value is something you HAVE, not
// something coming soon.
//
// The claim CTA is the exit from this page: earned time only lands on an app
// account created with this same verified email, so the button deep-links to
// the app's sign-up tab with the address prefilled (see appSignupUrl).
//
// Corner radius is derived, not picked: the full-width claim button inside sits
// in the box's bottom corners, so the box radius must be the button's 15px plus
// the 15px gap between their edges (p-3.5 + the 1px border) to stay concentric.
function RedemptionNote({ flow }: { flow: AccountFlow }) {
  return (
    <div className="mt-3 rounded-[30px] border border-teal-200 bg-teal-50/70 p-3.5 text-left">
      <p className="flex items-center gap-2 text-sm font-semibold text-teal-700">
        <Check size={15} className="shrink-0" />
        {COPY.rewardSummary(flow.earnedMonths)}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">{COPY.redeemNote}</p>
      <p className="mt-2.5 text-xs leading-relaxed text-slate-600">{COPY.claimNote}</p>
      <BtnLink role="primary" href={appSignupUrl(flow.email)} className="mt-3.5 w-full">
        {COPY.claimCta}
        <ArrowRight size={15} />
      </BtnLink>
    </div>
  );
}

// Locked 2-line layout: "Investing Answers" / "You Can Trust.", regardless of
// viewport width, rather than letting the browser wrap it naturally. Matches
// how the landing hero breaks the same headline.
function Headline() {
  const words = HERO.headline.split(" ");
  const lines = [words.slice(0, 2), words.slice(2)];
  return (
    <>
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.map((word, wi) => (
            <span key={wi}>
              {HERO_ACCENTS.includes(word) ? (
                <span
                  className="bg-clip-text text-transparent"
                  style={{ backgroundImage: gradient }}
                >
                  {word}
                </span>
              ) : (
                word
              )}
              {wi < line.length - 1 ? " " : ""}
            </span>
          ))}
        </span>
      ))}
    </>
  );
}

// Framed demo video, adapted from the frontend/ .demo-window but without the
// macOS-style chrome bar: just the rounded dark frame around the clip.
function DemoWindow({ src, aspect = "aspect-video" }: { src: string; aspect?: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/10 bg-[#141922] shadow-2xl">
      <div className={`${aspect} bg-black`}>
        <video
          src={src}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          className="h-full w-full object-cover"
        />
      </div>
    </div>
  );
}

// Replaces the email capture now that the program has ended. Sits in the same
// slot, so the hero keeps its shape. The email form is gone entirely rather than
// disabled: the service rejects a brand-new address with a 403, and offering an
// input that can only fail is worse than saying so plainly. Existing members are
// pointed at the nav's Sign in popover, which still runs the same /join call and
// still works for any address that already has a waitlist row.
function ProgramClosedNotice() {
  return (
    <div className="max-w-lg rounded-xl border border-slate-300 bg-white p-4 text-left shadow-sm">
      <p className="text-sm font-semibold text-slate-900">{COPY.programClosedHeading}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
        {COPY.programClosedBody}
      </p>
      <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
        {COPY.programClosedMember}
      </p>
    </div>
  );
}

function VerifyDialog({ flow }: { flow: AccountFlow }) {
  const [linkResent, setLinkResent] = useState(false);
  const resendLink = async () => {
    const ok = await flow.resendEmail();
    if (!ok) return;
    setLinkResent(true);
    window.setTimeout(() => setLinkResent(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-5 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-2xl">
        <h2 className="font-display text-xl font-bold tracking-tight text-slate-900">
          {COPY.magicHeading}
        </h2>
        <p className="mt-2 break-words text-sm text-slate-600">
          {COPY.magicInstruction(flow.email)}
        </p>
        {/* Real verification happens when the user clicks the emailed link, which
            opens the SPA at /verify?token=... This shortcut is a DEV-only preview
            of the account view; it is stripped from production builds. */}
        {import.meta.env.DEV && (
          <button
            type="button"
            onClick={flow.devSimulateVerify}
            className="btn-primary mt-6 w-full rounded-[15px] py-3 text-sm font-medium"
          >
            {COPY.magicSimulate}
          </button>
        )}
        <p className="mt-3 text-xs text-slate-400">{COPY.magicNote}</p>
        <div className="mt-4 flex justify-center gap-6 text-xs">
          <button
            type="button"
            onClick={resendLink}
            className="text-slate-500 transition hover:text-slate-900"
          >
            {linkResent ? COPY.magicResent : COPY.magicResend}
          </button>
          <button
            type="button"
            onClick={flow.dismissVerify}
            className="text-slate-400 transition hover:text-slate-700"
          >
            {COPY.changeEmail}
          </button>
        </div>
      </div>
    </div>
  );
}

// Sits in the exact slot the email input occupied, same border/padding/height,
// so verifying doesn't jump the layout from a slim input row to a tall card.
function VerifiedBox({ email, onLogout }: { email: string; onLogout: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
      <span className="flex min-w-0 items-center gap-2">
        <Check size={16} className="shrink-0 text-teal-600" />
        <span className="truncate">{COPY.verifiedAs(email)}</span>
      </span>
      <button
        type="button"
        onClick={onLogout}
        className="shrink-0 text-xs font-medium text-slate-400 transition hover:text-slate-700"
      >
        {COPY.logout}
      </button>
    </div>
  );
}

export default function Layout4() {
  const flow = useAccount();

  return (
    <div className="bg-[#f6f7f9] font-sans text-slate-900">
      {/* The persistent NavBar (App.tsx) sits fixed above; hero pads past it. */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-6 pb-20 pt-28 lg:grid-cols-[1fr_1.15fr] lg:pb-28 lg:pt-32">
        <div>
          <h1 className="max-w-xl font-display text-4xl font-bold leading-tight tracking-tight sm:text-5xl xl:text-6xl">
            <Headline />
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600 sm:text-lg">
            {HERO.subhead}
          </p>
          <div className="mt-8 max-w-lg">
            {/* The localStorage restore in useAccountFlow is what separates the
                two audiences: a stored lens_ref_code puts step at "account" on
                mount (returning member, view unchanged from before the program
                closed), anything else is a visitor with nothing to restore. */}
            {flow.step === "account" ? (
              <>
                <VerifiedBox email={flow.email} onLogout={flow.logout} />
                <RedemptionNote flow={flow} />
              </>
            ) : (
              <ProgramClosedNotice />
            )}
          </div>
          <p className="mt-3 text-sm text-slate-500">
            {COPY.alreadyHaveAccount}{" "}
            <a
              href={flow.appHref}
              className="font-medium text-teal-600 transition underline-sweep"
            >
              {COPY.openApp}
            </a>
          </p>
          <p className="mt-4 text-xs text-slate-500">{COPY.disclaimer}</p>
        </div>

        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute -inset-6 rounded-[2rem] opacity-15 blur-2xl"
            style={{ backgroundImage: gradient }}
          />
          <div className="relative">
            {flow.step === "account" ? (
              // No box at all here on purpose: no background, no border, no
              // shadow. This just needs to sit roughly where the hero video
              // was, not reproduce its frame. The aspect-ratio div still
              // reserves the same layout footprint (so nothing else on the
              // page shifts); the content is scaled up past it.
              <div className="aspect-[16/9] scale-125">
                <SignalReadout flow={flow} />
              </div>
            ) : (
              <DemoWindow src={vectorDemo} aspect="aspect-[16/9]" />
            )}
          </div>
        </div>
      </section>

      {/* The earning schedule is refer-to-earn messaging, so it is hidden from
          anyone who cannot act on it: with the program closed, a new visitor can
          neither join nor be referred. Returning members keep it, unchanged, as
          the context for the amount they already earned. */}
      {flow.step === "account" && (
      <section className="border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-6 py-20">
          <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {COPY.referralHeading}
          </h2>
          <p className="mt-2 max-w-xl text-slate-600">{COPY.referralSub}</p>

          <div className="relative mt-12 hidden md:block">
            <div
              className="absolute left-[10%] right-[10%] top-[15px] h-0.5 opacity-40"
              style={{ backgroundImage: gradient }}
            />
            <div className="relative grid grid-cols-5">
              {REFERRAL_MILESTONES.map((m, i) => {
                const last = i === REFERRAL_MILESTONES.length - 1;
                return (
                  <div key={m.referrals} className="flex flex-col items-center text-center">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full font-display text-xs font-bold text-slate-950 ring-4 ring-[#f6f7f9]"
                      style={{ backgroundImage: gradient }}
                    >
                      {m.referrals}
                    </span>
                    <p
                      className={`mt-3 font-display text-sm font-semibold ${
                        last ? "bg-clip-text text-transparent" : ""
                      }`}
                      style={last ? { backgroundImage: gradient } : undefined}
                    >
                      {m.reward}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {m.referrals} {COPY.referralUnit(m.referrals)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-8 space-y-2.5 md:hidden">
            {REFERRAL_MILESTONES.map((m, i) => {
              const last = i === REFERRAL_MILESTONES.length - 1;
              return (
                <div
                  key={m.referrals}
                  className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold text-slate-950"
                    style={{ backgroundImage: gradient }}
                  >
                    {m.referrals}
                  </span>
                  <div>
                    <p
                      className={`font-display text-sm font-semibold ${
                        last ? "bg-clip-text text-transparent" : ""
                      }`}
                      style={last ? { backgroundImage: gradient } : undefined}
                    >
                      {m.reward}
                    </p>
                    <p className="text-xs text-slate-500">
                      {m.referrals} {COPY.referralUnit(m.referrals)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      )}

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 pb-20 pt-10">
          <div className="flex flex-col gap-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <img
              src={lensArcDark}
              alt="Lens Arc"
              className="h-6 w-auto shrink-0 select-none self-start sm:self-center"
              draggable={false}
            />
            <p className="max-w-2xl leading-relaxed">{COPY.disclaimer}</p>
            <p className="shrink-0">{COPY.legal}</p>
          </div>
          <div className="mt-6 flex gap-5 text-xs text-slate-400 sm:mt-4">
            {Object.values(LEGAL_PAGES).map((page) => (
              <a key={page.path} href={page.path} className="transition hover:text-slate-700">
                {page.title}
              </a>
            ))}
          </div>
        </div>
      </footer>

      {flow.step === "verifying" && <VerifyDialog flow={flow} />}
    </div>
  );
}
