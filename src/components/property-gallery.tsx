"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";

export const DEMO_GALLERY_IMAGES = [
  {
    src: "/images/demo-bedroom.jpg",
    alt: "Bright double-sharing bedroom with study desks",
    caption: "Double Sharing Room",
  },
  {
    src: "/images/demo-lounge.jpg",
    alt: "Modern co-living common lounge and dining area",
    caption: "Common Lounge & Dining",
  },
  {
    src: "/images/demo-single-room.jpg",
    alt: "Cozy single-sharing studio bedroom by sunlit balcony",
    caption: "Single Sharing Suite",
  },
  {
    src: "/images/demo-exterior.jpg",
    alt: "Contemporary residential PG building exterior",
    caption: "Building Exterior",
  },
] as const;

export function getDemoCoverForProperty(propertyType?: string): string {
  switch (propertyType) {
    case "hostel":
      return "/images/demo-bedroom.jpg";
    case "co_living":
      return "/images/demo-lounge.jpg";
    default:
      return "/images/demo-exterior.jpg";
  }
}

export function PropertyGallery({
  propertyName,
}: {
  propertyName: string;
}) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((i) =>
          i === null ? 0 : (i + 1) % DEMO_GALLERY_IMAGES.length
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((i) =>
          i === null
            ? 0
            : (i - 1 + DEMO_GALLERY_IMAGES.length) % DEMO_GALLERY_IMAGES.length
        );
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [lightboxIndex]);

  const active =
    lightboxIndex !== null ? DEMO_GALLERY_IMAGES[lightboxIndex] : null;

  return (
    <>
      <div className="relative grid grid-cols-1 gap-2.5 overflow-hidden rounded-3xl sm:grid-cols-4 sm:grid-rows-2 sm:h-[360px]">
        {/* Primary Hero Photo */}
        <button
          type="button"
          onClick={() => setLightboxIndex(0)}
          className="group relative h-64 w-full cursor-pointer overflow-hidden rounded-2xl bg-zinc-200 sm:col-span-2 sm:row-span-2 sm:h-full sm:rounded-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={DEMO_GALLERY_IMAGES[0].src}
            alt={`${propertyName} — ${DEMO_GALLERY_IMAGES[0].alt}`}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
          <span className="absolute bottom-3 left-3 rounded-full bg-black/50 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
            {DEMO_GALLERY_IMAGES[0].caption}
          </span>
        </button>

        {/* Secondary Grid */}
        {DEMO_GALLERY_IMAGES.slice(1).map((img, idx) => (
          <button
            key={img.src}
            type="button"
            onClick={() => setLightboxIndex(idx + 1)}
            className={
              idx === 2
                ? "group relative hidden cursor-pointer overflow-hidden bg-zinc-200 sm:col-span-2 sm:block sm:h-full"
                : "group relative hidden cursor-pointer overflow-hidden bg-zinc-200 sm:block sm:h-full"
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.src}
              alt={`${propertyName} — ${img.alt}`}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="pointer-events-none absolute inset-0 bg-black/0 transition-colors group-hover:bg-black/10" />
            <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] font-medium text-white opacity-95 backdrop-blur-sm">
              {img.caption}
            </span>
          </button>
        ))}

        {/* Demo badge + View all photos button */}
        <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-700 shadow-sm backdrop-blur-sm">
          Sample Photos
        </span>

        <button
          type="button"
          onClick={() => setLightboxIndex(0)}
          className="absolute right-3 bottom-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-zinc-900 shadow-md backdrop-blur-sm transition-colors hover:bg-white"
        >
          <Images className="h-3.5 w-3.5 text-teal-700" />
          View all {DEMO_GALLERY_IMAGES.length} photos
        </button>
      </div>

      {/* Lightbox */}
      {active && lightboxIndex !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            className="absolute top-4 right-4 cursor-pointer rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
            aria-label="Close gallery"
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() =>
              setLightboxIndex(
                (lightboxIndex - 1 + DEMO_GALLERY_IMAGES.length) %
                  DEMO_GALLERY_IMAGES.length
              )
            }
            className="absolute left-4 cursor-pointer rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20"
            aria-label="Previous photo"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          <div className="flex max-h-[85vh] max-w-4xl flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.src}
              alt={active.alt}
              className="max-h-[75vh] w-auto rounded-2xl object-contain shadow-2xl"
            />
            <p className="mt-3 text-sm font-medium text-white">
              {active.caption}
              <span className="ml-2 text-xs text-zinc-400">
                ({lightboxIndex + 1} / {DEMO_GALLERY_IMAGES.length}) · Sample
                preview photo
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setLightboxIndex((lightboxIndex + 1) % DEMO_GALLERY_IMAGES.length)
            }
            className="absolute right-4 cursor-pointer rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20"
            aria-label="Next photo"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>
      )}
    </>
  );
}
