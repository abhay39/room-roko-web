"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Mail,
  MessageCircle,
  Share2,
} from "lucide-react";

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}
import { useToast } from "./toast-provider";
import { Button, Modal } from "./ui";
import { paiseToInr } from "@/lib/format";

export function SharePropertyButton({
  propertyName,
  slug,
  locality,
  city,
  startingRentPaise,
  availableBeds,
}: {
  propertyName: string;
  slug: string;
  locality: string;
  city: string;
  startingRentPaise: number;
  availableBeds: number;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPost, setCopiedPost] = useState(false);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/properties/${slug}`
      : `/properties/${slug}`;

  const rentText =
    startingRentPaise > 0 ? `${paiseToInr(startingRentPaise)}/mo` : "Check pricing";
  const bedsText =
    availableBeds > 0
      ? `${availableBeds} bed${availableBeds === 1 ? "" : "s"} available`
      : "Check availability";

  const shareMessage = `Check out ${propertyName} in ${locality}, ${city} — starting at ${rentText} (${bedsText}). View rooms, beds & food menu on RoomRoko:`;
  const fullPostText = `${shareMessage}\n${shareUrl}`;

  const handleOpen = async () => {
    setOpen(true);
  };

  const handleNativeShare = async () => {
    if (typeof navigator === "undefined" || !navigator.share) return;
    try {
      await navigator.share({
        title: `${propertyName} · RoomRoko`,
        text: shareMessage,
        url: shareUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const copyText = async (text: string, type: "link" | "post") => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "link") {
        setCopiedLink(true);
        toast.success("Link copied", "Clean slug URL copied to clipboard.");
        window.setTimeout(() => setCopiedLink(false), 1800);
      } else {
        setCopiedPost(true);
        toast.success("Post text copied", "Ready to paste anywhere.");
        window.setTimeout(() => setCopiedPost(false), 1800);
      }
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(fullPostText)}`;
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
    shareMessage
  )}&url=${encodeURIComponent(shareUrl)}`;
  const linkedinUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    shareUrl
  )}`;
  const mailUrl = `mailto:?subject=${encodeURIComponent(
    `${propertyName} — ${locality}, ${city}`
  )}&body=${encodeURIComponent(fullPostText)}`;

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <>
      <Button variant="secondary" size="sm" onClick={handleOpen}>
        <Share2 className="h-3.5 w-3.5 text-teal-700" />
        Share
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Share this property"
        description="Send the clean link or post it directly to WhatsApp, X, LinkedIn, or email."
        size="md"
      >
        <div className="space-y-5">
          {/* Ready-to-post preview */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Post preview
              </p>
              <button
                type="button"
                onClick={() => copyText(fullPostText, "post")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-teal-700 transition-colors hover:bg-teal-50"
              >
                {copiedPost ? (
                  <>
                    <Check className="h-3 w-3" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy caption
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-zinc-700">
              {shareMessage}
            </p>
          </div>

          {/* Copy clean URL */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-700">
              Clean property link
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="h-10 flex-1 truncate rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-700 focus:border-teal-600 focus:outline-none"
              />
              <Button
                variant="primary"
                className="shrink-0"
                onClick={() => copyText(shareUrl, "link")}
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy link
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Social Share Actions */}
          <div>
            <p className="mb-2.5 text-xs font-medium text-zinc-700">
              Share to
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100/80"
              >
                <MessageCircle className="h-4.5 w-4.5 text-emerald-600" />
                WhatsApp
              </a>
              <a
                href={twitterUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-3 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100"
              >
                <XIcon className="h-4.5 w-4.5 text-zinc-900" />
                X / Post
              </a>
              <a
                href={linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/60 px-3 py-3 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100/80"
              >
                <LinkedInIcon className="h-4.5 w-4.5 text-sky-700" />
                LinkedIn
              </a>
              <a
                href={mailUrl}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-3 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100/80"
              >
                <Mail className="h-4.5 w-4.5 text-amber-700" />
                Email
              </a>
            </div>
          </div>

          {canNativeShare && (
            <Button
              variant="secondary"
              className="w-full"
              onClick={handleNativeShare}
            >
              <Share2 className="h-4 w-4 text-teal-700" />
              More sharing options
            </Button>
          )}
        </div>
      </Modal>
    </>
  );
}
