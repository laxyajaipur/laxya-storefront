"use client";

import React from "react";
import Image from "next/image";
import { useCatalogProducts, useStorefrontMedia } from "@/components/catalog-provider";
import { useUIStore } from "@/stores/ui-store";

interface CategoryItem {
  id: string;
  name: string;
  categoryValue: string;
  image: string;
}

const categoriesList: CategoryItem[] = [
  {
    id: "kurta-sets",
    name: "Kurta Sets",
    categoryValue: "cotton-kurta-sets",
    image: "/products/LX-PCS-003-powder-blue-crepe-suit/01-front.JPG",
  },
  {
    id: "co-ord-sets",
    name: "Co-ord Sets",
    categoryValue: "co-ord-sets",
    image: "/products/LX-CPC-002-chinnon-printed-coord-set/front.jpg",
  },
  {
    id: "anarkalis",
    name: "Anarkalis",
    categoryValue: "anarkalis",
    image: "/products/LX-BHA-012-blue-handpainted-anarkali/front.jpg",
  },
  {
    id: "festive-sets",
    name: "Festive Sets",
    categoryValue: "festive-sets",
    image: "/products/LX-SHR-001-shimmery-sharara-set/01-front.JPG",
  },
];

export function ShopByCategory() {
  const products = useCatalogProducts();
  const { categoryImages } = useStorefrontMedia();
  const setSelectedGalleryTab = useUIStore((state) => state.setSelectedGalleryTab);

  const getCategoryImage = (categoryValue: string, fallbackSrc: string) => {
    if (categoryImages[categoryValue]) return categoryImages[categoryValue];
    const matchingProduct = products.find((p) =>
      p.category.includes(categoryValue as never),
    );
    return matchingProduct?.images?.[0] || fallbackSrc;
  };

  const handleCategoryClick = (categoryValue: string) => {
    setSelectedGalleryTab(categoryValue);
    const galleryElement = document.getElementById("gallery");
    if (galleryElement) {
      const offset = 80;
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = galleryElement.getBoundingClientRect().top;
      const offsetPosition = elementRect - bodyRect - offset;
      window.scrollTo({
        top: offsetPosition,
        behavior: "smooth",
      });
    }
  };

  return (
    <section id="categories" className="py-16 md:py-24 bg-alabaster border-t border-obsidian/5">
      <div className="mx-auto max-w-7xl px-6 md:px-12">
        {/* Header Title */}
        <div className="flex flex-col items-center text-center mb-12">
          <h2 className="font-serif text-3xl font-light tracking-wide text-obsidian sm:text-4xl md:text-5xl">
            Shop by Category
          </h2>
          <p className="mt-3 max-w-md text-xs sm:text-sm leading-relaxed tracking-wider text-obsidian/85 font-medium">
            Explore curated Jaipur ensembles by silhouette and occasion.
          </p>
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {categoriesList.map((cat) => (
            <div
              key={cat.id}
              onClick={() => handleCategoryClick(cat.categoryValue)}
              className="group relative overflow-hidden bg-white border border-obsidian/5 cursor-pointer shadow-sm transition-all duration-500 hover:shadow-xl hover:border-gold/30"
            >
              {/* Aspect Ratio Image Container */}
              <div className="relative aspect-[3/4] w-full overflow-hidden">
                <Image
                  src={getCategoryImage(cat.categoryValue, cat.image)}
                  alt={cat.name}
                  fill
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  sizes="(max-width: 768px) 50vw, 25vw"
                />
                {/* Subtle dark overlay gradient for readability */}
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian/85 via-obsidian/20 to-transparent transition-opacity duration-300 group-hover:from-obsidian/90" />
                
                {/* Content Overlay */}
                <div className="absolute inset-x-0 bottom-0 p-5 flex flex-col items-start justify-end text-white">
                  <h3 className="inline-block font-serif text-lg md:text-xl font-light tracking-wide text-white transition-all duration-300 group-hover:bg-white/95 group-hover:px-3 group-hover:py-1 group-hover:text-gold group-hover:font-medium">
                    {cat.name}
                  </h3>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
