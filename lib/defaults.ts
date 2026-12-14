import type { SiteSettings } from "./types";

// Fallbacks used until an administrator saves settings. Company details are
// intentionally empty: they must come from Himalayan Yogini, not be invented.
export const DEFAULT_SETTINGS: SiteSettings = {
  currency: { base: "USD", enabled: ["USD"], rates: {}, ratesUpdatedAt: null, mode: "manual" },
  previewNotice: false,
  weatherAttribution: "Weather data by Open-Meteo.com (CC BY 4.0)",
  company: { name: "Pala Trekking", tagline: "", email: "", phone: "", whatsapp: "", address: "", registration: "" },
  home: {
    heroTitle: "Nepal's great trails, planned honestly",
    heroSubtitle: "Four treks. Two starting cities. One honest price.",
    heroSecondLine: "Every trek page shows the day-by-day itinerary, 3D terrain, altitude profile and remaining places before you commit.",
    gatewaysTitle: "Start where you are",
    gatewaysIntro: "Kathmandu or Pokhara - your trek starts in one of two cities. From Kathmandu: Everest Base Camp and Langtang Valley. From Pokhara: Annapurna Base Camp and Ghorepani Poon Hill. Choose your gateway and we handle the rest from there.",
    featuredTitle: "Choose your trail",
    trustTitle: "What you see before you commit",
    trustPoints: [
      { title: "One honest total", body: "The total price, in the base currency, beside every total - other currencies are estimates only." },
      { title: "Live departure places", body: "How many places are booked and how many are left on each departure - never names or personal details." },
      { title: "Included and not included", body: "What is included and what is not, trek by trek - plus the day-by-day itinerary, 3D terrain view and altitude profile." },
      { title: "Plain-language cancellation", body: "The cancellation policy, in plain language, before you book." },
    ],
    closeTitle: "See the trek before you book",
    closeBody: "Every trek page shows the day-by-day itinerary, a 3D terrain view, the altitude profile, what is included and what is not, and how to prepare. No surprises at altitude, and none in the price.",
  },
};
