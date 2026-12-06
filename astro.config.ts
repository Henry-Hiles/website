import {
    defineConfig,
    fontProviders,
    passthroughImageService,
} from "astro/config"

export default defineConfig({
    trailingSlash: "never",
    build: { format: "directory" },
    image: { service: passthroughImageService() },
    fonts: [
        {
            provider: fontProviders.google(),
            name: "Geist",
            cssVariable: "--font-display",
            weights: ["300 800"],
            subsets: ["latin"],
            fallbacks: ["system-ui", "sans-serif"],
        },
    ],
})
