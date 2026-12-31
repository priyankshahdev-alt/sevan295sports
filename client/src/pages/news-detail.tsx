import { useEffect, useState } from "react";
import { cloudinaryAssetUrl } from "@/lib/cloudinary";
import { AlertCircle, ArrowLeft, CalendarDays } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { PageHero } from "@/components/layout/page-hero";
import { buttonStyles } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SkeletonBlock } from "@/components/ui/states";
import { api, type NewsItem } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { useSeo } from "@/lib/seo";

export function NewsDetailPage() {
  const { slug = "" } = useParams();
  const [item, setItem] = useState<NewsItem | null>(null);
  const [loading, setLoading] = useState(true);

  useSeo({
    enabled: Boolean(item),
    title: item?.title,
    description: item?.excerpt ?? (item ? `${item.title} — news and updates from ACTICOS Sports and Events.` : undefined),
    path: `/news/${slug}`,
    image: item?.imageUrl ?? undefined,
    type: "article",
    jsonLd: item
      ? {
          "@context": "https://schema.org",
          "@type": "NewsArticle",
          headline: item.title,
          description: item.excerpt ?? undefined,
          image: item.imageUrl ?? undefined,
          datePublished: item.publishedAt ?? undefined,
          articleSection: item.category,
          url: `https://acticossportsandevents.com/news/${item.slug}`,
          publisher: {
            "@type": "SportsOrganization",
            name: "ACTICOS Sports and Events",
            logo: { "@type": "ImageObject", url: cloudinaryAssetUrl("https://acticossportsandevents.com/brand/acticos-sports-events.png") },
          },
        }
      : null,
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .newsBySlug(slug)
      .then((next) => {
        if (active) setItem(next);
      })
      .catch(() => {
        if (!active) return;
        setItem(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="bg-surface py-16">
        <Container className="max-w-4xl space-y-6">
          <SkeletonBlock className="h-56" />
          <SkeletonBlock className="h-72" />
        </Container>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="grid min-h-[60vh] place-items-center bg-surface p-4">
        <div className="max-w-md rounded-2xl border border-line bg-white p-8 text-center text-sm text-ink-soft">
          <AlertCircle className="mx-auto h-6 w-6 text-ink" />
          <p className="mt-3 font-display text-xl font-bold text-ink">Story unavailable</p>
          <p className="mt-1">This article may have been moved or is not currently published.</p>
          <Link to="/news" className={buttonStyles({ size: "sm", className: "mt-5" })}>
            Back to news
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHero
        eyebrow={item.category}
        title={item.title}
        description={item.excerpt ?? ""}
        breadcrumb={[{ label: "Home", to: "/" }, { label: "News & Events", to: "/news" }, { label: "Story" }]}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs text-white/75">
          <CalendarDays className="h-3.5 w-3.5 text-accent" />
          {formatDateTime(item.publishedAt)}
        </span>
      </PageHero>

      <section className="bg-surface py-14 lg:py-20">
        <Container className="max-w-4xl">
          {item.imageUrl ? (
            <div className="mb-8 flex justify-center">
              <img
                src={item.imageUrl}
                alt={item.title}
                className="h-auto w-full rounded-2xl border border-line object-contain"
              />
            </div>
          ) : null}
          <article className="rounded-2xl border border-line bg-white p-7 text-base leading-8 text-ink-soft sm:p-10">
            {(item.body || item.excerpt || "")
              .split(/\n{2,}/)
              .filter(Boolean)
              .map((paragraph, index) => (
                <p key={index} className={index > 0 ? "mt-5" : ""}>
                  {paragraph}
                </p>
              ))}
          </article>
          <Link to="/news" className={buttonStyles({ variant: "outline", size: "md", className: "mt-7" })}>
            <ArrowLeft className="h-4 w-4" />
            All news and events
          </Link>
        </Container>
      </section>
    </>
  );
}
