import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CalendarDays, Check, Share2, X } from "lucide-react";

import type { NewsItem } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { editorialCricketImage } from "@/lib/tournament-images";

async function shareStory(item: NewsItem, onCopied: () => void) {
  const url = `${window.location.origin}/news/${item.slug}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: item.title, text: item.excerpt ?? item.title, url });
      return;
    }
  } catch {
    // Fallback to clipboard if user cancels or share fails
  }
  try {
    await navigator.clipboard.writeText(url);
    onCopied();
  } catch {
    // Ignore clipboard failure
  }
}

export function NewsStoryModal({
  item,
  cover,
  onClose,
}: {
  item: NewsItem | null;
  cover?: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!item) return;
    setCopied(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [item, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {item ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/75 p-3 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={item.title}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-line bg-white text-ink shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3.5 sm:px-6">
              <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                <span className="rounded-full border border-ink/10 bg-accent/25 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-ink">
                  {item.category}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
                  <CalendarDays className="h-3.5 w-3.5" />
                  {formatDate(item.publishedAt)}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close story"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-surface hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="flex justify-center">
                <img
                  src={cover || item.imageUrl || editorialCricketImage(0)}
                  alt={item.title}
                  decoding="async"
                  className="max-h-[40vh] w-auto max-w-full rounded-xl border border-line object-contain"
                />
              </div>

              <h2 className="mt-4 font-display text-2xl font-bold leading-tight text-ink sm:text-[28px]">
                {item.title}
              </h2>

              <div className="mt-3 space-y-3 whitespace-pre-line text-sm leading-relaxed text-ink-soft sm:text-[15px]">
                {item.body || item.excerpt || "No additional details provided."}
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line bg-surface px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={() =>
                  shareStory(item, () => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 2000);
                  })
                }
                className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink transition hover:border-ink"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-ink" /> : <Share2 className="h-3.5 w-3.5" />}
                {copied ? "Link Copied" : "Share Story"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-ink px-5 py-2 text-xs font-bold text-white transition hover:bg-accent hover:text-ink"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export function NewsStoryCard({
  item,
  index = 0,
  onReadMore,
}: {
  item: NewsItem;
  index?: number;
  onReadMore: (item: NewsItem, cover: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const cover = item.imageUrl || editorialCricketImage(index);
  const fullText = (item.excerpt || item.body || "").trim();

  const openStory = () => onReadMore(item, cover);

  return (
    <article className="group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-line bg-white transition-all duration-300 ease-out hover:-translate-y-1 hover:border-ink/35 hover:shadow-[0_18px_40px_-24px_rgba(10,10,10,0.2)]">
      <button
        type="button"
        onClick={openStory}
        aria-label={`Open story: ${item.title}`}
        className="absolute inset-0 z-10 cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      />

      <div className="pointer-events-none relative aspect-[16/10] w-full overflow-hidden bg-surface">
        <img
          src={cover}
          alt={item.title}
          loading={index < 3 ? "eager" : "lazy"}
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />
      </div>

      <div className="pointer-events-none flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="rounded-full border border-ink/10 bg-accent/25 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-ink">
            {item.category}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-ink-soft">
            <CalendarDays className="h-3.5 w-3.5" />
            {formatDate(item.publishedAt)}
          </span>
        </div>

        <h3 className="mt-3 font-display text-lg font-bold leading-snug tracking-[-0.02em] text-ink">
          {item.title}
        </h3>

        {fullText ? (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-soft">{fullText}</p>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-dashed border-line pt-3.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-ink">
            Read Full Story
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>

          <button
            type="button"
            onClick={() =>
              void shareStory(item, () => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2000);
              })
            }
            className="pointer-events-auto relative z-20 inline-flex items-center gap-1 font-medium text-ink-soft transition hover:text-ink"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-ink" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Share"}
          </button>
        </div>
      </div>
    </article>
  );
}
