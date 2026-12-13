export default defineNuxtConfig({
  ssr: false,
  devtools: { enabled: false },
  compatibilityDate: "2026-07-01",
  app: {
    head: {
      title: "НИЖЕ",
      htmlAttrs: { lang: "ru" },
      viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
    },
  },
});
