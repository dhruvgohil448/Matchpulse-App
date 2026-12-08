import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: ["/", "/live/", "/t/"], disallow: ["/a/", "/s/", "/api/"] }],
  };
}
