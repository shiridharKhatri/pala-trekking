# Pala Trekking — Himalayan Discovery & Booking Platform

An expedition discovery, comparison, and booking platform for Himalayan trekking in Nepal (Kathmandu and Pokhara gateways). Built with **Next.js 16 (App Router, Cache Components, Partial Prerendering)**, **React 19**, **MongoDB**, **MapLibre GL 3D**, and the **Scroll Craft** scroll-driven storytelling engine.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database & Seeding](#database--seeding)
- [Complete Routes Directory](#complete-routes-directory)
  - [Public Routes](#public-routes)
  - [Admin Dashboard Routes](#admin-dashboard-routes)
  - [API & Metadata Endpoints](#api--metadata-endpoints)
- [Architecture & Core Systems](#architecture--core-systems)
  - [Caching & Invalidation (`"use cache"`)](#caching--invalidation-use-cache)
  - [Security & Authentication](#security--authentication)
  - [Interactive 3D Terrain & Trail Tracing](#interactive-3d-terrain--trail-tracing)
  - [Elevation-Aware Weather Engine](#elevation-aware-weather-engine)
  - [Multicurrency Engine](#multicurrency-engine)
- [Scripts & Tooling](#scripts--tooling)
- [Production Deployment](#production-deployment)
- [License & Attributions](#license--attributions)

---

## Overview

Pala Trekking is an editorial-grade web platform engineered specifically for high-altitude trekking in Nepal. It combines natural documentary aesthetics with rigorous technical infrastructure: day-by-day itineraries, exact altitude profiles, elevation-aware weather forecasts at every overnight hut, an interactive 3D terrain map, live departure boards, and a multi-step booking request engine.

---

## Key Features

- **Dynamic Catalogue & Multi-Facet Filtering**: Filter treks by gateway city (Kathmandu / Pokhara), geographical region, duration, physical difficulty grade, and price with zero client-side lag and full no-JS support.
- **Side-by-Side Comparison Engine**: Compare up to 3 treks side-by-side across route metrics, elevation profiles, inclusions, difficulty, and gear requirements.
- **Elevation-Aware Route Weather**: Server-side Open-Meteo integration fetching temperature, precipitation, wind, and conditions adjusted for the precise altitude of each overnight stop.
- **Interactive 3D Terrain Map**: Built on MapLibre GL with AWS Open Data DEM terrain tiles, OpenFreeMap vector tiles, and real OpenStreetMap footpath trails traced between camps.
- **Live Anonymous Departure Board**: Displays confirmed and forming group departures with remaining spaces while strictly preserving traveller privacy.
- **Multicurrency Conversion**: Real-time currency conversions against administrator-defined exchange rates with transparent base-currency accounting.
- **Expedition Booking Workflow**: Multi-step booking request engine with date selectors, add-on experiences, medical declarations, honeypot spam protection, and printable confirmation receipts.
- **Complete Admin Panel**: Role-based management (`admin` and `content`) for bookings, departures, inquiries, itineraries, guides, blog articles, media, and immutable audit logs.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16.4.6 (App Router, Turbopack, Cache Components, Partial Prerendering) |
| **Language** | TypeScript 5 |
| **UI Library** | React 19.3.0 |
| **Database** | MongoDB 6+ / 7+ (Native Node.js Driver) |
| **Validation** | Zod 4 |
| **Styling** | Modern Vanilla CSS (Design Tokens, OKLab color mixing, IBM Plex Mono & Archivo fonts) |
| **Scroll Storytelling** | Scroll Craft Engine (device classes, scroll-driven viewport stages) |
| **3D Maps & GIS** | MapLibre GL 6.16.0, AWS Terrain Tiles, OpenStreetMap Overpass API |
| **Weather** | Open-Meteo Altitude-Aware Forecast API |

---

## Getting Started

### Prerequisites

- **Node.js**: v20.x or later
- **MongoDB**: Local MongoDB instance running on port `27017` or a MongoDB Atlas cloud cluster

### Local Installation

1. **Clone the repository and install dependencies**:
   ```bash
   git clone https://github.com/shiridharKhatri/pala-trekking.git
   cd pala-trekking
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local` to set your credentials (see [Environment Variables](#environment-variables)).

3. **Seed the database**:
   ```bash
   npm run seed          # Seeds core catalogue and itineraries
   npm run seed:content  # Seeds sample guide profiles and expedition blog posts
   npm run admin:create -- --email you@example.com   # Creates an admin, prints a one-time temporary password
   ```

4. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) to view the public website, or [http://localhost:3000/admin](http://localhost:3000/admin) for the management console.

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGODB_URI` | **Yes** | `mongodb://127.0.0.1:27017` | MongoDB connection URI (e.g. `mongodb+srv://...`) |
| `MONGODB_DB` | **Yes** | `palatrek` | Target MongoDB database name |
| `SITE_URL` | Optional | `http://localhost:3000` | Canonical public URL (auto-resolves on Vercel) |
| `OPEN_METEO_API_KEY` | Optional | — | Commercial API key for Open-Meteo (optional in development) |

---

## Database & Seeding

The platform runs on MongoDB collections:

- `treks`: Full trek profiles, stats, route stages, day-by-day itineraries, and GeoJSON tracks.
- `stayPoints`: Named overnight stops with exact latitudes, longitudes, and elevations.
- `gateways`: Gateway cities (`kathmandu`, `pokhara`) with logistics and elevations.
- `regions`: Geographical trekking zones (Everest / Khumbu, Annapurna, Langtang, etc.).
- `departures`: Fixed group dates with capacity limits, status, and pricing.
- `experiences`: Optional add-on experiences (e.g., helicopter flights, heritage tours).
- `guides`: Certified guide profiles with biographies, languages, and assigned routes.
- `posts`: Expedition blog articles and Himalayan advice with guide attribution.
- `bookings`: Booking requests containing party details, dates, add-ons, and review status.
- `inquiries`: Direct customer communication inquiries.
- `settings`: Global site configuration (currencies, preview notices, company info).
- `audit`: Immutable event log recording all administrative modifications with IP & timestamp.
- `users` & `sessions`: Admin credentials, scrypt password hashes, and hashed session tokens.

### Seeding Commands:
- `npm run seed`: Inserts catalogue data only if collections are empty.
- `npm run admin:create -- --email you@example.com [--name "Name"] [--role admin|content]`: Creates an admin user with a random temporary password, printed once. First sign-in forces a password change. Add `--reset` to issue a new temporary password for an existing user.
- `npm run seed -- --reset`: Drops and recreates catalogue content (preserves active customer bookings).
- `npm run seed -- --reset --all`: Drops and regenerates everything including booking records.
- `npm run seed:content`: Inserts sample guide profiles and blog posts into empty collections.
- `npm run seed:demo`: Injects demo bookings, inquiries, and customer activity for testing.

---

## Complete Routes Directory

### Public Routes

| Route | File Path | Description | Key Features |
|---|---|---|---|
| `/` | `app/(site)/page.tsx` | **Platform Homepage** | High-altitude hero with scroll parallax, gateway city entry points, curated featured treks, live departures highlight, and trust standards. |
| `/treks` | `app/(site)/treks/page.tsx` | **Trek Discovery Catalogue** | Multi-attribute filtering (gateway, region, duration, difficulty grade, search). Works with and without JavaScript. |
| `/treks/[slug]` | `app/(site)/treks/[slug]/page.tsx` | **Trek Dossier & Itinerary** | Complete expedition profile: elevation facts, live elevation-aware weather forecasts per camp, interactive 3D terrain map with trail line, altimeter ascent chart, day-by-day itinerary, inclusions/exclusions, gear advice, and `TouristTrip` JSON-LD schema. |
| `/gateways/[slug]` | `app/(site)/gateways/[slug]/page.tsx` | **Gateway City Guide** | Dedicated hubs for Kathmandu and Pokhara: elevation, transport logistics, regional breakdown, and catalogue filter. |
| `/compare` | `app/(site)/compare/page.tsx` | **Trek Comparison Tool** | Side-by-side comparison matrix for up to 3 treks (`/compare?treks=a,b,c`). Compares durations, altitudes, walking hours, difficulty, season, and prices. |
| `/departures` | `app/(site)/departures/page.tsx` | **Live Departure Board** | Calendar and list views of all upcoming departures with status flags (`forming`, `confirmed`, `almost full`, `full`, `closed`) and remaining slots. |
| `/experiences` | `app/(site)/experiences/page.tsx` | **Optional Experiences** | Add-on expedition experiences (scenic flights, cultural extensions, rest-day activities) with pricing and compatible treks. |
| `/experiences/[slug]` | `app/(site)/experiences/[slug]/page.tsx` | **Experience Detail** | Full description, duration, pricing, logistics, and eligible trek list for a specific experience. |
| `/guides` | `app/(site)/guides/page.tsx` | **Guide Directory** | Directory of licensed local Himalayan trekking guides and wilderness leaders. |
| `/guides/[slug]` | `app/(site)/guides/[slug]/page.tsx` | **Guide Profile** | Guide biography, language capabilities, mountaineering certifications, led routes, and written articles. |
| `/blog` | `app/(site)/blog/page.tsx` | **Expedition Journal** | Articles, preparation guides, gear recommendations, and route stories with tag filtering. |
| `/blog/[slug]` | `app/(site)/blog/[slug]/page.tsx` | **Article View** | Long-form reading experience with guide author attribution, related treks, reading time, and `BlogPosting` JSON-LD schema. |
| `/book/[slug]` | `app/(site)/book/[slug]/page.tsx` | **Booking Request Form** | Multi-step request engine: departure selection, custom dates, party size, add-on checkboxes, emergency contact, dietary/medical notes, and mandatory acknowledgements. |
| `/book/confirmation/[ref]` | `app/(site)/book/confirmation/[ref]/page.tsx` | **Booking Receipt** | Clean receipt slip displaying the generated reference (`PT-XXXXXXXX`), status badge, financial summary, and a 3-step review timeline. |
| `/saved` | `app/(site)/saved/page.tsx` | **Saved Treks Drawer** | View bookmarked expeditions synchronized with browser `localStorage`. |
| `/faqs` | `app/(site)/faqs/page.tsx` | **Help & FAQs** | Categorized answers covering permits, altitude sickness, packing lists, payment terms, and weather. |
| `/contact` | `app/(site)/contact/page.tsx` | **Inquiries & Custom Treks** | General inquiry form with honeypot spam protection, IP rate limiting, and database storage. |
| `/about` | `app/(site)/about/page.tsx` | **About Pala Trekking** | Company background, porter safety ethics, environmental policies, and local mountain community support. |
| `/terms` | `app/(site)/terms/page.tsx` | **Terms of Service** | Expedition contracts, booking requirements, liability waivers, and client responsibilities. |
| `/privacy` | `app/(site)/privacy/page.tsx` | **Privacy Policy** | Data handling transparency (client details are never published or sold). |
| `/cancellation-policy` | `app/(site)/cancellation-policy/page.tsx` | **Cancellation Policy** | Refund tiers, force majeure rules, mountain weather disruptions, and rescheduling policies. |
| `/credits` | `app/(site)/credits/page.tsx` | **Photo & Map Attributions** | Complete attribution for Wikimedia Commons photography (CC BY / CC BY-SA) and OpenStreetMap contributors. |
| `/*` | `app/not-found.tsx` | **Custom 404 Page** | High-altitude not-found screen with search redirect and top trek links. |

---

### Admin Dashboard Routes

All admin routes live under `/admin` and require an authenticated session cookie:

| Route | File Path | Role | Description |
|---|---|---|---|
| `/admin/login` | `app/admin/login/page.tsx` | Public | Secure admin sign-in with scrypt password verification, IP-based rate limiting, and brute-force protection. |
| `/admin` | `app/admin/(panel)/page.tsx` | Admin, Content | Central dashboard: operational metrics, active departure health, urgent booking requests, and system status. |
| `/admin/analytics` | `app/admin/(panel)/analytics/page.tsx` | Admin | Commercial analytics: monthly bookings, revenue breakdown, traveller totals, and top routes. |
| `/admin/bookings` | `app/admin/(panel)/bookings/page.tsx` | Admin | Complete booking request management ledger with status filtering (`new`, `reviewing`, `confirmed`, `closed`). |
| `/admin/bookings/[id]` | `app/admin/(panel)/bookings/[id]/page.tsx` | Admin | Booking detail editor: update status, record offline payments, add internal notes, and review add-ons. |
| `/admin/bookings/new` | `app/admin/(panel)/bookings/new/page.tsx` | Admin | Tool to manually create offline or phone reservations into the system. |
| `/admin/departures` | `app/admin/(panel)/departures/page.tsx` | Admin | Manage departure dates, adjust capacity limits, set pricing adjustments, and toggle public visibility. |
| `/admin/treks` | `app/admin/(panel)/treks/page.tsx` | Admin, Content | Manage trek catalogue, verify sample data markers, and review route details. |
| `/admin/[entity]` | `app/admin/(panel)/[entity]/page.tsx` | Admin, Content | Dynamic entity manager for `gateways`, `regions`, `stayPoints`, `experiences`, `advisories`, `guides`, `posts`, `faqs`, and `pages`. |
| `/admin/[entity]/[id]` | `app/admin/(panel)/[entity]/[id]/page.tsx` | Admin, Content | Schema-driven form editor with Markdown support, coordinate pickers, and live validation. |
| `/admin/home` | `app/admin/(panel)/home/page.tsx` | Content | Curator for homepage headline copy, hero cards, and featured trek order. |
| `/admin/settings` | `app/admin/(panel)/settings/page.tsx` | Admin | Global settings: currency exchange rates, company profile, sample data preview notice, and weather API keys. |
| `/admin/inquiries` | `app/admin/(panel)/inquiries/page.tsx` | Admin, Content | Customer contact inquiry inbox with status toggles (`new`, `answered`). |
| `/admin/media` | `app/admin/(panel)/media/page.tsx` | Admin, Content | Media library to upload, inspect, and organize image assets. |
| `/admin/activity` | `app/admin/(panel)/activity/page.tsx` | Admin | Immutable audit log tracking every user login, update, creation, and deletion event with timestamp and IP. |
| `/admin/users` | `app/admin/(panel)/users/page.tsx` | Admin | User account administration: invite team members, assign roles (`admin` vs `content`), and deactivate accounts. |
| `/admin/account` | `app/admin/(panel)/account/page.tsx` | Admin, Content | Account management for the currently signed-in user to update email and change passwords. |

---

### API & Metadata Endpoints

| Endpoint | File Path | Method | Description |
|---|---|---|---|
| `/admin/bookings/export` | `app/admin/(panel)/bookings/export/route.ts` | `GET` | Generates a streaming CSV export of all filtered booking requests. |
| `/robots.txt` | `app/robots.ts` | `GET` | Dynamically generated robots rules disallowing `/admin` and `/book/` while declaring the sitemap index. |
| `/sitemap.xml` | `app/sitemap.ts` | `GET` | Dynamic XML sitemap indexing all published treks, gateways, experiences, guides, and blog articles. |
| `/icon.svg` | `app/icon.svg` | `GET` | Scalable vector site icon and browser tab favicon. |

---

## Architecture & Core Systems

### Caching & Invalidation (`"use cache"`)

All public read operations in `lib/data/public.ts` leverage Next.js 16 `"use cache"` with cache tags (`catalogue`, `departures`, `content`, `settings`, `guides`, `posts`).

```ts
export async function getSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("catalogue"); // defined in next.config.ts
  cacheTag(TAGS.settings);
  // ...
}
```

- **Instant Revalidation**: When an administrator saves changes in `/admin`, the relevant cache tag is invalidated via `revalidateTag()`, updating the public site immediately without rebuilding.
- **Cache-Safe Database Connection**: `lib/db.ts` caches the `MongoClient` instance synchronously on `globalThis` (not as a module-scoped Promise), ensuring compatibility with Next.js Cache Components rules.

### Security & Authentication

- **Password Storage**: Passwords are cryptographically hashed using **scrypt** with unique 16-byte random salts.
- **Session Tokens**: 32-byte cryptographically secure random session tokens stored as SHA-256 hashes in MongoDB with automatic TTL expiration.
- **Cookie Security**: `HttpOnly`, `SameSite=Lax`, and `Secure` cookies with path scoping.
- **Content Security Policy (CSP)**: Strict CSP in `next.config.ts` blocking framing (`frame-ancestors 'none'`), foreign form targets, and unauthorized script injection.
- **Rate Limiting & Honeypots**: Public inquiry and booking forms enforce per-IP rate limits (5 submissions / 10 minutes) and invisible honeypot fields to neutralize automated bots.

### Interactive 3D Terrain & Trail Tracing

1. **Map Engine**: Built on **MapLibre GL** with worker assets bundled locally.
2. **Terrain Elevation**: Uses AWS Open Data Terrain Tiles (Terrarium format) with terrain exaggeration (`1.35x`) for authentic Himalayan relief.
3. **Footpath Trail Tracing**:
   ```bash
   node scripts/trace-trails.mjs
   ```
   Queries the OpenStreetMap Overpass API within bounding boxes to trace walking paths between each day's stay points, storing actual trails as GeoJSON `routeTrack` properties on each trek.

### Elevation-Aware Weather Engine

Implemented in `lib/weather.ts`:
- Queries Open-Meteo's high-resolution mountain model.
- Automatically adjusts temperatures using lapse-rate compensation based on the exact altitude (`elevationM`) of each overnight hut.
- Gracefully handles offline states, rate limits, and dates outside the 16-day forecast window by providing historical seasonal guidance.

### Multicurrency Engine

- Prices are stored and transacted in a base currency (default: `USD`).
- Visitors can toggle currencies (`USD`, `EUR`, `GBP`, `AUD`, `CAD`, `SGD`, `NPR`) from the header.
- Estimated conversions are calculated on the client using administrator-configured exchange rates while clearly stating the base currency at checkout.

---

## Scripts & Tooling

```bash
# Development & Building
npm run dev              # Starts Next.js development server with Turbopack
npm run build            # Copies MapLibre worker and runs production build
npm run start            # Starts the production server
npm run typecheck        # Runs TypeScript compiler check with --noEmit
npm run lint             # Runs ESLint checks

# Database Management
npm run seed             # Seeds catalogue, stays, and initial administrator
npm run seed:content     # Seeds guide profiles and expedition blog articles
npm run seed:demo        # Seeds demo customer bookings and inquiries
node scripts/seed.mjs --reset        # Resets catalogue without deleting bookings
node scripts/seed.mjs --reset --all  # Drops and recreates entire database

# GIS & Map Assets
node scripts/trace-trails.mjs        # Traces trails for all treks via OpenStreetMap
node scripts/trace-trails.mjs <slug> # Traces trails for a single trek
node scripts/copy-maplibre-worker.mjs # Prebuild hook to copy vendor maplibre worker
```

---

## Production Deployment

### 1. MongoDB Atlas Configuration
1. Create a MongoDB Atlas cluster.
2. Under **Network Access**, add your hosting IP or `0.0.0.0/0` (Allow Access from Anywhere).
3. Under **Database Access**, create a user with read/write permissions.

### 2. Vercel Deployment
1. Import the repository in [Vercel](https://vercel.com).
2. Set the Environment Variables:
   - `MONGODB_URI`: Your MongoDB Atlas connection string.
   - `MONGODB_DB`: `palatrek`
   - `SITE_URL`: `https://your-domain.com` (must include `https://`)
3. Deploy. Once deployed, run `npm run seed`, `npm run seed:content` and `npm run admin:create -- --email you@example.com` locally pointing at the Atlas URI to populate the production catalogue.

---

## License & Attributions

- **Software**: Proprietary, developed for Pala Trekking.
- **Scroll Craft**: MIT License (`vendor/scrollcraft/`).
- **Map Data**: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL).
- **Terrain Data**: Mapzen / AWS Open Data Elevation Program.
- **Photography**: Wikimedia Commons under Creative Commons licenses (CC BY / CC BY-SA / CC0), documented in full on `/credits`.
