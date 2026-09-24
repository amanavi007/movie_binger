import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Movie Binger",
    short_name: "Binger",
    description: "Tonight's movie, picked for you — or for the whole group.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0a0d",
    theme_color: "#0b0a0d",
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
