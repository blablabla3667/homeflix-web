"use client";

import Image from "next/image";
import { useState } from "react";
import { CornerFrame } from "@/components/ui/corner-frame";

type BackdropStatus = "loading" | "loaded" | "error";

export function HomeHeroBackdrop({ src }: { src: string }) {
  const [status, setStatus] = useState<BackdropStatus>("loading");

  return (
    <div className={`hf-home-hero__backdrop hf-home-hero__backdrop--${status}`} aria-hidden="true">
      <Image
        src={src}
        alt=""
        fill
        priority
        unoptimized
        sizes="100vw"
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
      />
      <CornerFrame className="hf-home-hero__corner-frame" />
    </div>
  );
}
