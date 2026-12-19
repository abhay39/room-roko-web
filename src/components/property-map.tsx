"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Navigation,
} from "lucide-react";
import { cn } from "@/lib/format";

export function PropertyMap({
  lat,
  lng,
  name,
  address,
}: {
  lat: number;
  lng: number;
  name: string;
  address?: string;
}) {
  const [mapMode, setMapMode] = useState<"m" | "k">("m");
  const [copied, setCopied] = useState(false);

  const coordsText = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
    `${lat},${lng}`
  )}&z=15&t=${mapMode}&output=embed`;
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${lat},${lng}`
  )}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat},${lng}`
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(coordsText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white shadow-sm shadow-zinc-900/[0.03]">
      <div className="flex items-center justify-between gap-2 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <MapPin className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">Location</h2>
            <p className="text-[11px] text-zinc-500">Interactive Google Map</p>
          </div>
        </div>

        <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setMapMode("m")}
            className={cn(
              "cursor-pointer rounded-md px-2.5 py-1 transition-colors",
              mapMode === "m"
                ? "bg-white text-zinc-900 shadow-xs"
                : "text-zinc-500 hover:text-zinc-900"
            )}
          >
            Map
          </button>
          <button
            type="button"
            onClick={() => setMapMode("k")}
            className={cn(
              "cursor-pointer rounded-md px-2.5 py-1 transition-colors",
              mapMode === "k"
                ? "bg-white text-zinc-900 shadow-xs"
                : "text-zinc-500 hover:text-zinc-900"
            )}
          >
            Satellite
          </button>
        </div>
      </div>

      <div className="relative h-60 w-full border-y border-zinc-100 bg-zinc-100">
        <iframe
          key={`${lat}-${lng}-${mapMode}`}
          title={`Map location for ${name}`}
          src={embedUrl}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>

      <div className="space-y-3 p-4">
        {address && (
          <p className="text-xs leading-relaxed text-zinc-600">{address}</p>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-50 px-3 py-2">
          <code className="font-mono text-[11px] font-medium text-zinc-700">
            {coordsText}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-zinc-600 transition-colors hover:bg-white hover:text-zinc-900"
            title="Copy coordinates"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-medium text-white shadow-xs transition-colors hover:bg-teal-800"
          >
            <Navigation className="h-3.5 w-3.5" />
            Directions
          </a>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 shadow-xs transition-colors hover:bg-zinc-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Maps
          </a>
        </div>
      </div>
    </div>
  );
}
