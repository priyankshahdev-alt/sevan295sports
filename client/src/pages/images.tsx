import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Camera, Download, Loader2, X } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { CtaStrip } from "@/components/ui/cta-strip";
import { SectionHeading } from "@/components/ui/section-heading";
import { api, type MediaImage } from "@/lib/api";
import { galleryImageTitle } from "@/lib/format";
import { editorialCricketImage } from "@/lib/tournament-images";
import { EASE_EDITORIAL, StaggerGroup, StaggerItem } from "@/motion";

function imageDisplayTitle(image: MediaImage): string {
  const category = image.category.toLowerCase();
  const fallback = category.includes("tournament")
    ? "Tournament Highlights"
    : category.includes("event")
      ? "Event Highlights"
      : category.includes("team")
        ? "Team Moments"
        : "ACTICOS Moment";
  return galleryImageTitle(image.name, fallback);
}

async function downloadImage(url: string, name: string) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Download failed");
    const blob = await response.blob();
    const extension = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
    const fileName = `${name.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "acticos-image"}.${extension}`;
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function ImagesPage() {
  const [images, setImages] = useState<MediaImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MediaImage | null>(null);

  useEffect(() => {
    let active = true;
    const load = () => {
      setLoading(true);
      api
        .media()
        .then((rows) => {
          if (!active) return;
          setImages(rows.filter((row) => !["logos", "players"].includes(row.category.toLowerCase())));
        })
        .catch(() => undefined)
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    load();
    window.addEventListener("acticos:data-updated", load);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("acticos:data-updated", load);
      window.removeEventListener("focus", load);
    };
  }, []);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [selected]);

  return (
    <>
      <PageHero
        eyebrow="Gallery"
        title="Images"
        description="Tournaments, events, activities and everything in between — photographs from across the Acticos calendar, posted by our team."
        backgroundImage={editorialCricketImage(0)}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "Images" }]}
      >
        <Link to="/contact" className={buttonStyles({ variant: "accent", size: "md" })}>
          Talk to our team
          <ArrowRight className="h-4 w-4" />
        </Link>
      </PageHero>

      <section className="bg-surface py-16 lg:py-24">
        <Container>
          <SectionHeading
            eyebrow="From the ground"
            title={
              <>
                Glimpses from <span className="text-flame-700">every moment</span>
              </>
            }
            description="A running gallery of tournament days, corporate events, community activities and the people who make them happen."
          />

          {loading ? (
            <div className="mt-10 flex items-center justify-center rounded-2xl border border-line bg-white p-16 text-sm text-ink-soft">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-ink" />
              Loading gallery…
            </div>
          ) : images.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-line bg-white p-10 text-center sm:p-14">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-ink text-accent">
                <Camera className="h-6 w-6" strokeWidth={1.8} />
              </span>
              <p className="mt-5 font-display text-2xl font-bold text-ink">Gallery coming soon</p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                Photos from our tournaments, events and community activities will appear here. Check back soon, or talk
                to our team about what is coming up next.
              </p>
              <Link to="/contact" className={buttonStyles({ size: "md", className: "mt-5" })}>
                Talk to our team
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <StaggerGroup className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((image, index) => {
                const title = imageDisplayTitle(image);
                return (
                  <StaggerItem key={image.id}>
                    <div className="group relative">
                      <button
                        type="button"
                        onClick={() => setSelected(image)}
                        aria-label={`Open ${title}`}
                        className="block w-full overflow-hidden rounded-2xl border border-line bg-ink text-left transition-all duration-300 hover:-translate-y-1 hover:border-ink/40 hover:shadow-[0_22px_45px_-30px_rgba(10,10,10,0.32)]"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-ink">
                          <img
                            src={image.url}
                            alt={title}
                            loading={index < 3 ? "eager" : "lazy"}
                            decoding="async"
                            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                          />
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void downloadImage(image.url, title)}
                        aria-label={`Download ${title}`}
                        className="absolute right-3 top-3 z-10 inline-flex h-9 items-center gap-1.5 rounded-full bg-ink/80 px-3 text-[11px] font-semibold text-white backdrop-blur transition hover:bg-ink"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerGroup>
          )}
        </Container>
      </section>

      <AnimatePresence>
        {selected ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={imageDisplayTitle(selected)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/85 p-4 backdrop-blur-sm sm:p-8"
            onClick={() => setSelected(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
              onClick={(event) => event.stopPropagation()}
              className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-ink"
            >
              <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void downloadImage(selected.url, imageDisplayTitle(selected))}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-accent px-4 text-xs font-bold text-ink backdrop-blur transition hover:bg-accent-dark"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close image"
                  className="grid h-10 w-10 place-items-center rounded-full bg-ink/70 text-white backdrop-blur transition hover:bg-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <img
                src={selected.url}
                alt={imageDisplayTitle(selected)}
                className="max-h-[82vh] w-full object-contain"
              />
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <CtaStrip
        eyebrow="Capture the day"
        title="Planning something worth photographing?"
        description="Leagues, tours, corporate festivals or a community day — tell us what is coming and we will help you stage it."
        primaryLabel="Start a conversation"
        primaryTo="/contact"
        secondaryLabel="Explore services"
        secondaryTo="/services"
      />
    </>
  );
}
