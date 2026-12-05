"use client";

import Image from "next/image";
import styles from "./BrandLogo.module.css";

interface BrandLogoProps {
  className?: string;
  priority?: boolean;
  decorativeFlag?: boolean;
  onClick?: () => void;
}

export function BrandLogo({
  className = "",
  priority = false,
  decorativeFlag = false,
  onClick,
}: BrandLogoProps) {
  function handleClick() {
    onClick?.();
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("producto") || url.searchParams.has("categoria")) {
        url.searchParams.delete("producto");
        url.searchParams.delete("categoria");
        url.hash = "inicio";
        window.history.replaceState(null, "", url);
      }
      const home = document.getElementById("inicio");
      if (home) {
        home.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        });
      } else {
        window.scrollTo({ top: 0 });
      }
    }
  }

  return (
    <a
      href="#inicio"
      className={`${styles.logo} ${className}`}
      aria-label="Quechua Bolivia, inicio"
      onClick={handleClick}
    >
      <Image
        src="/branding/logo.webp"
        width={190}
        height={45}
        alt="QUECHUA BOLIVIA"
        priority={priority}
      />
      <span
        className={styles.flag}
        role={decorativeFlag ? undefined : "img"}
        aria-label={decorativeFlag ? undefined : "Bandera de Bolivia"}
        aria-hidden={decorativeFlag ? true : undefined}
      >
        <i />
        <i />
        <i />
      </span>
    </a>
  );
}
