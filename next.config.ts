import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: {
    // Default is bottom-left, where it sits on top of the audio toggle and
    // swallows its clicks. Dev-only; has no effect on a production build.
    position: "top-right",
  },
};

export default nextConfig;
