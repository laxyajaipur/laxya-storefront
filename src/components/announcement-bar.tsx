import React from "react";
import Link from "next/link";
import { Truck } from "lucide-react";

const ANNOUNCEMENTS = [
  "Flat ₹100 Off (Up to ₹1,499) • ₹150 Off Above ₹1,499",
  "Free Shipping on All Prepaid Orders",
  "Express Delivery Across India",
  "Premium Ethnic Wear",
];

export function AnnouncementBar() {
  return (
    <div
      role="region"
      aria-label="Store announcements"
      className="w-full overflow-hidden bg-gold text-alabaster border-b border-obsidian/10 select-none"
    >
      <Link
        href="/shipping"
        className="block py-2 focus:outline-none"
        aria-label="Free shipping on all prepaid orders — View shipping policy"
      >
        <div className="flex w-max animate-marquee-scroll hover:[animation-play-state:paused]">
          {[0, 1].map((copyIdx) => (
            <div
              key={copyIdx}
              aria-hidden={copyIdx === 1}
              className="flex shrink-0 items-center"
            >
              {[0, 1, 2].map((repeatIdx) => (
                <React.Fragment key={repeatIdx}>
                  {ANNOUNCEMENTS.map((text, itemIdx) => (
                    <span
                      key={`${repeatIdx}-${itemIdx}`}
                      className="inline-flex items-center gap-2.5 px-6 text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.22em] whitespace-nowrap"
                    >
                      {itemIdx === 0 && (
                        <Truck className="h-3.5 w-3.5 shrink-0 opacity-90" strokeWidth={1.6} />
                      )}
                      <span>{text}</span>
                      <span aria-hidden="true" className="text-alabaster/45 pl-4">
                        ✦
                      </span>
                    </span>
                  ))}
                </React.Fragment>
              ))}
            </div>
          ))}
        </div>
      </Link>
    </div>
  );
}
