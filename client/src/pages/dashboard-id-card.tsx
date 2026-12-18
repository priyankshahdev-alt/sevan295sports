import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, ArrowLeft, Download, Loader2, Pencil } from "lucide-react";
import { Link } from "react-router-dom";

import { Logo } from "@/components/brand/logo";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SkeletonBlock } from "@/components/ui/states";
import { api, type ProfileResponse } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { digitalIdUrl, memberIdFromUserId } from "@/lib/digital-id";
import { formatDate, initials, roleLabel } from "@/lib/format";

export function DashboardIdCardPage() {
  const { user, token } = useAuth();
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingPdf, setSavingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    if (!token) return;
    setLoading(true);
    api
      .profile(token)
      .then((next) => {
        if (active) setData(next);
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Unable to load your ID card.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (!user) return null;

  const profile = data?.profile ?? null;
  const displayName = data?.user.name ?? user.name;
  const avatarUrl = data?.user.avatarUrl ?? user.avatarUrl ?? "";
  const playerInitials = profile?.playerInitials || initials(displayName);
  const memberId = memberIdFromUserId(user.id);
  const qrValue = digitalIdUrl(user.id);
  const isPlayer = data?.status.isPlayer ?? false;
  const incomplete = isPlayer && (!profile?.playingStyle || !profile?.playerInitials);

  const handleSavePdf = async () => {
    const element = cardRef.current;
    if (!element || savingPdf) return;
    setSavingPdf(true);
    setPdfError(null);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      if (document.fonts?.ready) await document.fonts.ready;
      await Promise.all(
        Array.from(element.querySelectorAll("img")).map((image) =>
          image.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                image.onload = () => resolve();
                image.onerror = () => resolve();
              }),
        ),
      );

      const rect = element.getBoundingClientRect();
      const cssWidth = Math.max(1, Math.round(rect.width));
      const cssHeight = Math.max(1, Math.round(rect.height));
      const scale = Math.min(3, Math.max(2, window.devicePixelRatio || 2));
      const canvas = await html2canvas(element, {
        backgroundColor: null,
        scale,
        useCORS: true,
        allowTaint: false,
        logging: false,
        imageTimeout: 15000,
        width: cssWidth,
        height: cssHeight,
        onclone: (clonedDoc) => {
          // html2canvas does not understand oklab() values emitted by Tailwind v4's
          // color-mix utilities, so pin the card's palette to explicit rgba values.
          const style = clonedDoc.createElement("style");
          style.textContent = `
            #id-card-print { border-color: rgba(255,255,255,0.10) !important; background-color: #0a0a0a !important; color: #ffffff !important; }
            #id-card-print .bg-ink { background-color: #0a0a0a !important; }
            #id-card-print .text-ink { color: #0a0a0a !important; }
            #id-card-print .bg-accent { background-color: #b7f24d !important; }
            #id-card-print .text-accent { color: #b7f24d !important; }
            #id-card-print .bg-white { background-color: #ffffff !important; }
            #id-card-print .text-white { color: #ffffff !important; }
            #id-card-print .border-white\\/10 { border-color: rgba(255,255,255,0.10) !important; }
            #id-card-print .border-white\\/15 { border-color: rgba(255,255,255,0.15) !important; }
            #id-card-print .text-white\\/40 { color: rgba(255,255,255,0.40) !important; }
            #id-card-print .text-white\\/45 { color: rgba(255,255,255,0.45) !important; }
            #id-card-print .text-white\\/60 { color: rgba(255,255,255,0.60) !important; }
            #id-card-print .text-white\\/70 { color: rgba(255,255,255,0.70) !important; }
            #id-card-print .text-white\\/90 { color: rgba(255,255,255,0.90) !important; }
            #id-card-print h2 { line-height: 1.16 !important; overflow: visible !important; }
            #id-card-print [data-id-role] { padding-top: 0 !important; padding-bottom: 8px !important; }
          `;
          clonedDoc.head.appendChild(style);
        },
      });

      const margin = 24;
      const pageWidth = cssWidth + margin * 2;
      const pageHeight = cssHeight + margin * 2;
      const pdf = new jsPDF({
        orientation: pageWidth >= pageHeight ? "landscape" : "portrait",
        unit: "pt",
        format: [pageWidth, pageHeight],
        compress: true,
      });
      pdf.setFillColor(255, 255, 255);
      pdf.rect(0, 0, pageWidth, pageHeight, "F");
      pdf.addImage(
        canvas.toDataURL("image/png"),
        "PNG",
        margin,
        margin,
        cssWidth,
        cssHeight,
        undefined,
        "FAST",
      );
      pdf.save(`ACTICOS-ID-${memberId}.pdf`);
    } catch (caught) {
      setPdfError(caught instanceof Error ? caught.message : "Unable to save your ID card as PDF.");
    } finally {
      setSavingPdf(false);
    }
  };

  return (
    <>
      <PageHero
        eyebrow="User dashboard"
        title="My ID Card"
        description="Your official ACTICOS digital member pass — save it as a PDF or scan the QR at match check-in."
        breadcrumb={[{ label: "Home", to: "/" }, { label: "My Dashboard", to: "/dashboard" }, { label: "My ID Card" }]}
      />
      <DashboardNav />

      <section className="bg-surface py-12 lg:py-16">
        <Container className="max-w-4xl">
          {loading ? (
            <SkeletonBlock className="h-80" />
          ) : error ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          ) : (
            <>
              {incomplete ? (
                <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-ink/15 bg-accent/25 p-4 text-sm text-ink sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-medium">Add your playing style and initials to complete your ID card.</p>
                  <Link to="/dashboard/profile" className={buttonStyles({ size: "sm", className: "shrink-0" })}>
                    Complete profile
                  </Link>
                </div>
              ) : null}

              <div className="flex justify-center">
                <div
                  id="id-card-print"
                  ref={cardRef}
                  className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-ink p-6 text-white sm:p-8"
                >
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-accent" aria-hidden />

                  <div className="relative">
                    <div className="flex items-start justify-between gap-3">
                      <Logo variant="light" className="h-11" />
                      <div className="text-right">
                        <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-accent">Official Digital ID</p>
                        <p className="mt-1 font-display text-lg font-bold leading-none text-white">Season 2026</p>
                      </div>
                    </div>

                    <div className="mt-7 grid gap-5 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                      <div className="flex w-24 flex-col items-center">
                        {avatarUrl ? (
                          <img
                            src={avatarUrl}
                            alt={displayName}
                            className="h-28 w-24 rounded-xl border border-white/15 object-cover"
                          />
                        ) : (
                          <span className="grid h-28 w-24 place-items-center rounded-xl bg-accent font-display text-4xl font-extrabold text-ink">
                            {initials(displayName)}
                          </span>
                        )}
                        <span data-id-role className="mt-1.5 whitespace-nowrap rounded-full bg-accent px-3 py-1 text-[9px] font-bold uppercase leading-none tracking-wider text-ink">
                          {roleLabel(user.roles[0] ?? "player")}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/45">Member</p>
                        <h2 className="mt-1 truncate font-display text-3xl font-extrabold uppercase leading-none text-white sm:text-4xl">
                          {displayName}
                        </h2>
                        <p className="mt-2 font-display text-lg font-bold tracking-[0.18em] text-accent">{playerInitials}</p>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-white/70">
                          <span>{profile?.playingStyle || "Playing style —"}</span>
                          {profile?.bloodGroup ? <span>Blood {profile.bloodGroup}</span> : null}
                        </div>
                      </div>

                      <div className="flex flex-col items-center gap-2">
                        <div className="rounded-xl bg-white p-2">
                          <QRCodeSVG
                            value={qrValue}
                            size={104}
                            level="M"
                            marginSize={0}
                            bgColor="#ffffff"
                            fgColor="#0A0A0A"
                            title={`ACTICOS digital ID ${memberId}`}
                          />
                        </div>
                        <p className="font-mono text-[10px] tracking-[0.12em] text-white/60">{memberId}</p>
                        <p className="text-[8px] font-semibold uppercase tracking-[0.16em] text-white/40">
                          Scan to verify
                        </p>
                      </div>
                    </div>

                    <div className="mt-7 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 text-xs sm:grid-cols-3">
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/40">Member ID</p>
                        <p className="tabular-nums mt-1 font-semibold text-white/90">{memberId}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/40">Date of birth</p>
                        <p className="mt-1 font-semibold text-white/90">
                          {profile?.dateOfBirth ? formatDate(profile.dateOfBirth) : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/40">Blood group</p>
                        <p className="mt-1 font-semibold text-white/90">{profile?.bloodGroup || "—"}</p>
                      </div>
                    </div>

                  </div>
                </div>
              </div>

              {pdfError ? (
                <div className="mx-auto mt-6 flex max-w-2xl items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  {pdfError}
                </div>
              ) : null}

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleSavePdf()}
                  disabled={savingPdf}
                  className={buttonStyles({ size: "md" })}
                >
                  {savingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  {savingPdf ? "Saving PDF…" : "Save PDF"}
                </button>
                <Link to="/dashboard/profile" className={buttonStyles({ variant: "outline", size: "md" })}>
                  <Pencil className="h-4 w-4" />
                  Edit profile
                </Link>
                <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink transition hover:underline">
                  <ArrowLeft className="h-4 w-4" />
                  Back to dashboard
                </Link>
              </div>
            </>
          )}
        </Container>
      </section>
    </>
  );
}
