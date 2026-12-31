import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FirstLook",
    short_name: "FirstLook",
    description: "Find local businesses with no website, and pitch with the website already made.",
    start_url: "/app",
    display: "standalone",
    background_color: "#f4f2ef",
    theme_color: "#f4f2ef",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
