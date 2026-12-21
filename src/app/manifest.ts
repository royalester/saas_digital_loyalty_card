import type { MetadataRoute } from "next";
import { brand } from "@/config/brand";

export default function manifest(): MetadataRoute.Manifest {
  return { name: brand.name, short_name: brand.name, description: brand.tagline, start_url: "/wallet", display: "standalone", background_color: "#ffffff", theme_color: "#d3202b", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
