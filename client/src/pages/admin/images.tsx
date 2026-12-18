import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { AlertCircle, ImagePlus, Loader2, Trash2, Upload } from "lucide-react";

import {
  AdminModal,
  AdminPageHeader,
  adminCardClass,
  adminFieldClass,
  adminLabelClass,
} from "@/components/admin/admin-ui";
import { adminButtonStyles as buttonStyles } from "@/components/admin/admin-ui";
import { api, type MediaImage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, galleryImageTitle } from "@/lib/format";
import { resizeImageFile } from "@/lib/image";
import { cn } from "@/lib/utils";

export function AdminImagesPage() {
  const { token, user } = useAuth();
  const canManage = Boolean(user?.roles.some((role) => ["super_admin", "tournament_admin"].includes(role)));
  const [images, setImages] = useState<MediaImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("general");
  const [url, setUrl] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await api.media();
      setImages(rows);
    } catch {
      setImages([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const openCreate = () => {
    setName("");
    setCategory(filter === "all" ? "general" : filter);
    setUrl("");
    setFormError(null);
    setModalOpen(true);
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await resizeImageFile(file, 1000);
      setUrl(dataUrl);
      if (!name) {
        const suggested = galleryImageTitle(file.name, "");
        if (suggested) setName(suggested);
      }
      setFormError(null);
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Could not process the image.");
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    if (!url) {
      setFormError("Upload an image or paste an image URL.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await api.createMedia(token, {
        name: name.trim() || "Untitled image",
        url,
        category: category.trim() || "general",
      });
      setModalOpen(false);
      await load();
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Unable to add image.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (image: MediaImage) => {
    if (!token) return;
    if (!window.confirm(`Delete image "${image.name}"?`)) return;
    try {
      await api.deleteMedia(token, image.id);
      setImages((rows) => rows.filter((row) => row.id !== image.id));
      window.dispatchEvent(new Event("acticos:data-updated"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to delete image.");
    }
  };

  const visibleImages =
    filter === "all" ? images : images.filter((image) => image.category.toLowerCase() === filter);

  return (
    <div className="mx-auto w-full max-w-[1500px]">
      <AdminPageHeader
        eyebrow="Management"
        title="Images"
        description="Manage logos, player photos, tournament and event media, and the public Images gallery."
        actions={
          canManage ? (
            <button type="button" onClick={openCreate} className={buttonStyles({ size: "md", className: "px-5" })}>
              <ImagePlus className="h-4 w-4" />
              Add image
            </button>
          ) : null
        }
      />

      {error ? (
        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-1.5">
        {["all", "general", "logos", "players", "teams", "tournaments", "events"].map((item) => {
          const count =
            item === "all" ? images.length : images.filter((image) => image.category.toLowerCase() === item).length;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium capitalize transition-colors",
                filter === item
                  ? "bg-ink text-white"
                  : "text-ink-soft hover:bg-white hover:text-ink",
              )}
            >
              {item}
              <span className="tabular-nums opacity-60">{count}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] text-ink-soft">
        Upload tournament, event and activity photos here — they appear in the public{" "}
        <span className="font-semibold text-ink">Images</span> gallery.
      </p>

      {loading ? (
        <div className={cn("mt-8 flex items-center justify-center p-14 text-sm text-ink-soft", adminCardClass)}>
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-ink" />
          Loading media…
        </div>
      ) : images.length === 0 ? (
        <div className={cn("mt-8 p-12 text-center", adminCardClass)}>
          <ImagePlus className="mx-auto h-10 w-10 text-ink-soft/40" />
          <p className="mt-3 font-display text-2xl font-bold text-ink">No images yet</p>
          <p className="mt-1 text-sm text-ink-soft">Upload a logo, player photo, tournament artwork or event photo.</p>
          {canManage ? (
            <button type="button" onClick={openCreate} className={buttonStyles({ size: "sm", className: "mt-4" })}>
              Add the first image
            </button>
          ) : null}
        </div>
      ) : visibleImages.length === 0 ? (
        <div className={cn("mt-8 p-10 text-center", adminCardClass)}>
          <ImagePlus className="mx-auto h-8 w-8 text-ink-soft/40" />
          <p className="mt-3 text-sm font-semibold text-ink">No {filter} images yet</p>
          <p className="mt-1 text-sm text-ink-soft">
            Add an image with the {filter} category to see it here.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visibleImages.map((image) => (
            <figure key={image.id} className={cn("group overflow-hidden", adminCardClass)}>
              <div className="relative h-44 bg-surface">
                <img src={image.url} alt={image.name} className="h-full w-full object-cover" />
                {canManage ? (
                  <button
                    type="button"
                    onClick={() => void handleDelete(image)}
                    aria-label={`Delete ${image.name}`}
                    className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-white/95 text-red-500 opacity-0 shadow transition group-hover:opacity-100 hover:bg-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
              <figcaption className="p-4">
                <p className="truncate text-sm font-semibold text-ink">{image.name}</p>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-soft">
                  <span className="capitalize">{image.category}</span>
                  <span className="tabular-nums">{formatDateTime(image.createdAt)}</span>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      <p className="mt-4 text-[11px] text-ink-soft">
        Images are stored as compressed uploads. External CDN or R2 links are also supported.
      </p>

      <AdminModal
        open={modalOpen}
        title="Add image"
        description="Upload an image, choose a category, and it appears on the matching public page."
        onClose={() => setModalOpen(false)}
      >
        {formError ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {formError}
          </div>
        ) : null}

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="img-name" className={adminLabelClass}>
              Image name
            </label>
            <input
              id="img-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Team logo / tournament banner"
              className={adminFieldClass}
            />
          </div>
          <div>
            <label htmlFor="img-category" className={adminLabelClass}>
              Category
            </label>
            <select
              id="img-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className={adminFieldClass}
            >
              <option value="general">General</option>
              <option value="logos">Logos</option>
              <option value="players">Players</option>
              <option value="teams">Teams</option>
              <option value="tournaments">Tournaments</option>
              <option value="events">Events</option>
            </select>
          </div>
          <div>
            <label htmlFor="img-url" className={adminLabelClass}>
              Image URL
            </label>
            <input
              id="img-url"
              value={url.startsWith("data:") ? "" : url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://… or upload below"
              className={adminFieldClass}
            />
            <div className="mt-2 flex items-center gap-2">
              <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={buttonStyles({ variant: "outline", size: "sm" })}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload image
              </button>
              {url ? <span className="text-[11px] font-medium text-emerald-600">Image ready</span> : null}
            </div>
          </div>
          {url ? (
            <div className="overflow-hidden rounded-lg bg-surface">
              <img src={url} alt="Preview" className="max-h-64 w-full object-contain" />
            </div>
          ) : null}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={buttonStyles({ variant: "outline", size: "md" })}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className={buttonStyles({ size: "md" })}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Add image
            </button>
          </div>
        </form>
      </AdminModal>
    </div>
  );
}
