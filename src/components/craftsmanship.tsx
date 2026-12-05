"use client";

import React from "react";
import { Truck, Headphones, RefreshCw, Lock } from "lucide-react";

export function Craftsmanship() {
  const brandUSPs = [
    {
      icon: Truck,
      title: "Free Shipping",
      description: "On all prepaid orders",
    },
    {
      icon: Headphones,
      title: "Easy Support",
      description: "Quick help on WhatsApp & DM",
    },
    {
      icon: RefreshCw,
      title: "Easy Exchanges",
      description: "Hassle-free size exchange",
    },
    {
      icon: Lock,
      title: "Secure Payments",
      description: "100% safe checkout",
    },
  ];

  return (
    <section id="about-us" className="py-20 bg-alabaster border-t border-b border-obsidian/5 md:py-28">
      <div className="mx-auto max-w-5xl px-6 md:px-12">
        
        {/* Brand Narrative Section */}
        <div className="text-center max-w-3xl mx-auto mb-20">
          <div className="flex flex-col items-center">
            <h2 className="font-serif text-3xl md:text-4xl font-semibold tracking-wide text-obsidian mb-8">
              About us
            </h2>

            <div className="space-y-6 text-base md:text-lg leading-relaxed tracking-wide text-obsidian font-serif font-normal text-left md:text-center">
              <p className="font-semibold italic text-obsidian text-lg md:text-xl">
                &ldquo;Made for the woman who loves ethnic, but effortless.&rdquo;
              </p>

              <p className="text-obsidian font-normal leading-relaxed">
                What began as an unexpected turn from a conventional career path became a mother-daughter venture, built around a shared love for beautiful clothing and the joy of creating something from scratch.
              </p>

              <p className="text-obsidian font-normal leading-relaxed">
                While westernwear has always been a personal favourite, ethnicwear has always brought a different kind of excitement — choosing the right fabric, finding the perfect colour, putting the details together, and watching an idea come to life.
              </p>

              <p className="text-obsidian font-normal leading-relaxed">
                Today, that love has taken shape as Laxya — thoughtfully curated and created ethnicwear, where beautiful fabrics, colours and silhouettes come together with a modern perspective.
              </p>

              <p className="text-obsidian font-normal leading-relaxed">
                Laxya is about keeping the charm of ethnicwear, while giving it a touch that feels a little more today.
              </p>
            </div>

            <div className="mt-10 pt-6 border-b border-gold/30 pb-4 inline-block">
              <h4 className="font-serif text-2xl md:text-3xl font-bold tracking-wide text-gold italic">
                Ethnic, through a modern lens
              </h4>
            </div>
          </div>
        </div>

        {/* Brand USPs Strip */}
        <div
          id="craftsmanship"
          className="grid grid-cols-2 lg:grid-cols-4 gap-8 border-t border-obsidian/20 pt-10"
        >
          {brandUSPs.map((usp, idx) => {
            const Icon = usp.icon;
            return (
              <div
                key={idx}
                className="flex flex-col items-center text-center px-2 py-2"
              >
                <Icon className="h-6 w-6 text-obsidian mb-3" strokeWidth={1.5} />
                <h3 className="font-serif text-lg md:text-xl font-normal tracking-wide text-obsidian">
                  {usp.title}
                </h3>
                <p className="mt-1.5 text-xs tracking-wide text-obsidian/70">
                  {usp.description}
                </p>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}

