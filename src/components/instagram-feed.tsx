"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { useStorefrontMedia } from "@/components/catalog-provider";
import { useUIStore } from "@/stores/ui-store";
import { ChevronLeft, ChevronRight, ExternalLink, Play, ShoppingBag, X } from "lucide-react";

const INSTAGRAM_URL = "https://www.instagram.com/laxya.jaipur";

function InstagramGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function formatPostDate(timestamp?: string): string | null {
  if (!timestamp) return null;
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
  });
}

export function InstagramFeed() {
  const { instagramPosts, logoUrl } = useStorefrontMedia();
  const openQuickView = useUIStore((state) => state.openQuickView);
  const posts = (instagramPosts || []).slice(0, 10);

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const activePost = selectedIndex !== null ? posts[selectedIndex] : null;

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedIndex === null || posts.length === 0) return;
    setSelectedIndex((selectedIndex - 1 + posts.length) % posts.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedIndex === null || posts.length === 0) return;
    setSelectedIndex((selectedIndex + 1) % posts.length);
  };

  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev - 1 + posts.length) % posts.length,
        );
      } else if (e.key === "ArrowRight") {
        setSelectedIndex((prev) =>
          prev === null ? null : (prev + 1) % posts.length,
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedIndex, posts.length]);

  if (posts.length === 0) {
    return null;
  }

  const formattedDate = formatPostDate(activePost?.timestamp);
  const count = posts.length;
  const gridClass =
    count <= 3
      ? "grid-cols-1 sm:grid-cols-3"
      : count === 4
        ? "grid-cols-2 md:grid-cols-4"
        : count === 5
          ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-5"
          : count === 6
            ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
            : count === 8
              ? "grid-cols-2 sm:grid-cols-4"
              : "grid-cols-2 sm:grid-cols-3 md:grid-cols-5";
  const tileAspectClass = count <= 6 ? "aspect-[4/5]" : "aspect-square";
  const tileSizes =
    count === 6
      ? "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 17vw"
      : count === 4 || count === 8
        ? "(max-width: 640px) 50vw, 25vw"
        : "(max-width: 640px) 50vw, (max-width: 768px) 33vw, 20vw";

  return (
    <section id="instagram" className="py-16 md:py-24 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-12">
        {/* Centered Header */}
        <div className="flex flex-col items-center text-center mb-10">
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 font-serif text-2xl sm:text-3xl font-light tracking-wide text-obsidian hover:text-gold transition-colors"
          >
            <InstagramGlyph className="h-5 w-5 text-gold" />
            <span>Instagram: @laxya.jaipur</span>
          </a>
        </div>

        {/* Seamless Responsive Instagram Grid */}
        <div className={`grid ${gridClass} gap-0.5 bg-obsidian/5`}>
          {posts.map((post, idx) => (
            <button
              key={post.id}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              aria-label={
                post.caption
                  ? `View post: ${post.caption}`
                  : `View @laxya.jaipur post ${idx + 1}`
              }
              className={`group relative ${tileAspectClass} w-full overflow-hidden bg-alabaster block cursor-pointer focus:outline-none`}
            >
              <Image
                src={post.imageUrl}
                alt={post.caption || "LAXYA Jaipur on Instagram"}
                fill
                className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                sizes={tileSizes}
              />

              {/* Subtle Reel / Instagram Badge */}
              <div className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-obsidian/55 text-white backdrop-blur-xs transition-transform duration-300 group-hover:scale-110">
                {post.isReel ? (
                  <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                ) : (
                  <InstagramGlyph className="h-3.5 w-3.5" />
                )}
              </div>

              {/* Hover Overlay */}
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-obsidian/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100 px-3 text-center">
                <InstagramGlyph className="h-6 w-6 text-white mb-1.5" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white">
                  {post.isReel ? "Watch Reel" : "View Post"}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* In-Site Instagram Lightbox Modal */}
      <Dialog
        open={selectedIndex !== null}
        onOpenChange={(open) => !open && setSelectedIndex(null)}
      >
        {activePost && (
          <DialogPortal>
            <DialogOverlay className="fixed inset-0 bg-black/80 backdrop-blur-xs z-[9998]" />

            <DialogPrimitive.Content
              onClick={() => setSelectedIndex(null)}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-8 outline-none pointer-events-auto"
            >
              <DialogPrimitive.Title className="sr-only">
                Instagram post by @laxya.jaipur
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="sr-only">
                Instagram post media and caption viewer
              </DialogPrimitive.Description>

              {/* Top-Right Close Button */}
              <button
                type="button"
                onClick={() => setSelectedIndex(null)}
                className="fixed right-4 top-4 sm:right-6 sm:top-6 z-[10001] flex h-10 w-10 items-center justify-center rounded-full text-white/85 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                aria-label="Close post viewer"
              >
                <X className="h-6 w-6" />
              </button>

              {/* Outer Left / Right Navigation Arrows */}
              {posts.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="fixed left-2 sm:left-6 top-1/2 -translate-y-1/2 z-[10001] flex h-10 w-10 items-center justify-center rounded-full text-white/85 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                    aria-label="Previous post"
                  >
                    <ChevronLeft className="h-7 w-7" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="fixed right-2 sm:right-6 top-1/2 -translate-y-1/2 z-[10001] flex h-10 w-10 items-center justify-center rounded-full text-white/85 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
                    aria-label="Next post"
                  >
                    <ChevronRight className="h-7 w-7" />
                  </button>
                </>
              )}

              {/* Split Modal Card */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative grid w-full max-w-4xl max-h-[88vh] md:grid-cols-12 overflow-hidden rounded-md bg-white shadow-2xl"
              >
                {/* Left: Post Image / Video */}
                <div className="relative md:col-span-7 bg-obsidian min-h-[300px] sm:min-h-[420px] md:min-h-[540px] flex items-center justify-center overflow-hidden">
                  {activePost.videoUrl ? (
                    <video
                      key={activePost.id}
                      src={activePost.videoUrl}
                      poster={activePost.imageUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="h-full max-h-[60vh] md:max-h-[88vh] w-full object-contain bg-black"
                    />
                  ) : (
                    <Image
                      key={activePost.id}
                      src={activePost.imageUrl}
                      alt={activePost.caption || "LAXYA Jaipur Instagram post"}
                      fill
                      className="object-cover object-top"
                      sizes="(max-width: 768px) 95vw, 520px"
                      priority
                    />
                  )}
                </div>

                {/* Right: Handle, Caption, Date & Actions */}
                <div className="md:col-span-5 flex flex-col justify-between bg-white max-h-[42vh] md:max-h-[88vh]">
                  {/* Header: Brand Avatar + Handle */}
                  <div className="flex items-center justify-between border-b border-obsidian/10 px-5 py-4 shrink-0">
                    <a
                      href={INSTAGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 group"
                    >
                      <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gold/10 border border-gold/25 overflow-hidden shrink-0">
                        <Image
                          src={logoUrl}
                          alt="LAXYA."
                          width={32}
                          height={32}
                          className="h-5 w-auto object-contain"
                        />
                      </div>
                      <span className="text-sm font-semibold tracking-wide text-obsidian group-hover:text-gold transition-colors">
                        laxya.jaipur
                      </span>
                    </a>
                  </div>

                  {/* Scrollable Caption */}
                  <div className="flex-1 overflow-y-auto px-5 py-4 text-xs sm:text-sm leading-relaxed text-obsidian/80 whitespace-pre-line">
                    {activePost.caption ||
                      "Explore contemporary Jaipur-crafted ethnicwear by LAXYA."}
                  </div>

                  {/* Footer: Date + Actions */}
                  <div className="border-t border-obsidian/10 px-5 py-3.5 flex items-center justify-between gap-3 shrink-0 bg-alabaster/40">
                    <span className="text-[11px] text-obsidian/50 tracking-wide">
                      {formattedDate || "laxya.jaipur"}
                    </span>

                    <div className="flex items-center gap-3">
                      {activePost.productId && (
                        <button
                          type="button"
                          onClick={() => {
                            const pid = activePost.productId;
                            setSelectedIndex(null);
                            if (pid) openQuickView(pid);
                          }}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold hover:underline underline-offset-4 cursor-pointer"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>Shop Look</span>
                        </button>
                      )}
                      <a
                        href={activePost.permalink || INSTAGRAM_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.12em] text-obsidian/70 hover:text-obsidian transition-colors"
                      >
                        <span>Instagram</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </DialogPrimitive.Content>
          </DialogPortal>
        )}
      </Dialog>
    </section>
  );
}
