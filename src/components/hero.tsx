"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { useStorefrontMedia } from "@/components/catalog-provider";
import { useUIStore } from "@/stores/ui-store";
import Image from "next/image";

export function Hero() {
  const { heroSlides } = useStorefrontMedia();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const setSelectedGalleryTab = useUIStore((state) => state.setSelectedGalleryTab);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentImageIndex((prevIndex) => (prevIndex + 1) % heroSlides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      const offset = 80; // navbar height
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = element.getBoundingClientRect().top;
      const elementPosition = elementRect - bodyRect;
      const offsetPosition = elementPosition - offset;

      window.scrollTo({
        top: offsetPosition,
        behavior: "smooth"
      });
    }
  };

  const safeIndex = heroSlides.length > 0 ? currentImageIndex % heroSlides.length : 0;
  const currentSlide = heroSlides[safeIndex] || { src: "/products/banners/bannerImg1.JPG", objectPosition: "object-center" };

  return (
    <section className="relative h-[92vh] w-full overflow-hidden bg-alabaster">
      {/* Background Images with Cross-fade */}
      <div className="absolute inset-0">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={currentImageIndex}
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: "easeInOut" }}
            className="absolute inset-0 h-full w-full"
          >
            <Image
              src={currentSlide.src}
              alt="Laxya Luxury Collection"
              fill
              priority
              className={`object-cover ${currentSlide.objectPosition}`}
              sizes="100vw"
            />
          </motion.div>
        </AnimatePresence>
        {/* Soft elegant text gradient to ensure readability while preserving image clarity */}
        <div className="absolute inset-0 bg-gradient-to-r from-alabaster/90 via-alabaster/40 to-transparent w-full md:w-1/2 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-alabaster/40 via-transparent to-transparent pointer-events-none" />
      </div>

      {/* Content Container */}
      <div className="relative flex h-full w-full items-center px-5 sm:px-8 md:px-10 lg:px-12 z-10">
        <div className="flex w-fit max-w-full flex-col items-center text-center">
          {/* Small Centered Eyebrow */}
          <motion.span
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.15 }}
            className="text-xs sm:text-sm md:text-base font-semibold uppercase tracking-[0.22em] text-obsidian/85"
          >
            CURATED &amp; CREATED
          </motion.span>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.25 }}
            className="mt-2 font-serif text-xl font-normal uppercase leading-[1.2] tracking-[0.06em] text-obsidian sm:whitespace-nowrap sm:text-2xl md:text-[1.75rem] lg:text-[1.9rem]"
          >
            CONTEMPORARY ETHNIC WEAR
          </motion.h1>

          {/* Dual CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="mt-8 flex flex-wrap justify-center gap-4"
          >
            <Button
              variant="gold"
              onClick={() => {
                setSelectedGalleryTab("all");
                scrollToSection("gallery");
              }}
              className="px-8 py-3 text-xs tracking-[0.2em] font-medium shadow-md hover:shadow-lg transition-all"
            >
              SHOP NOW
            </Button>
            <Button
              variant="outline"
              onClick={() => scrollToSection("about-us")}
              className="px-8 py-3 text-xs tracking-[0.2em] font-medium"
            >
              OUR STORY
            </Button>
          </motion.div>
        </div>
      </div>

      {/* Slide Indicators / Dots */}
      <div className="absolute bottom-8 right-6 z-10 flex gap-2 md:right-12">
        {heroSlides.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrentImageIndex(index)}
            className={`h-1.5 transition-all duration-500 rounded-full cursor-pointer ${
              index === safeIndex ? "w-6 bg-gold" : "w-1.5 bg-obsidian/20 hover:bg-obsidian/45"
            }`}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>
    </section>
  );
}
