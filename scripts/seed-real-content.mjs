// Seed / update Pala Trekking with the real website content (Dec 2026).
//
// Safe & idempotent: updates copy, overviews, highlights, gateways, experiences,
// settings.home, About page, and replaces FAQs with the 10 real Q&As.
// Does NOT delete bookings, departures, inquiries, users, audit logs,
// day-by-day trek itineraries, or legal draft placeholders.
//
// Usage:
//   npm run seed:real
//   node scripts/seed-real-content.mjs

import { MongoClient } from "mongodb";
import { readFileSync, existsSync } from "node:fs";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const client = await new MongoClient(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017").connect();
const db = client.db(process.env.MONGODB_DB ?? "palatrek");
const now = new Date();

// 1. Settings -> Home copy
const homeCopy = {
  heroTitle: "Nepal's great trails, planned honestly",
  heroSubtitle: "Four treks. Two starting cities. One honest price.",
  heroSecondLine: "Every trek page shows the day-by-day itinerary, 3D terrain, altitude profile and remaining places before you commit.",
  gatewaysTitle: "Start where you are",
  gatewaysIntro:
    "Kathmandu or Pokhara - your trek starts in one of two cities. From Kathmandu: Everest Base Camp and Langtang Valley. From Pokhara: Annapurna Base Camp and Ghorepani Poon Hill. Choose your gateway and we handle the rest from there.",
  featuredTitle: "Choose your trail",
  trustTitle: "What you see before you commit",
  trustPoints: [
    {
      title: "One honest total",
      body: "The total price, in the base currency, beside every total - other currencies are estimates only.",
    },
    {
      title: "Live departure places",
      body: "How many places are booked and how many are left on each departure - never names or personal details.",
    },
    {
      title: "Included and not included",
      body: "What is included and what is not, trek by trek - plus the day-by-day itinerary, 3D terrain view and altitude profile.",
    },
    {
      title: "Plain-language cancellation",
      body: "The cancellation policy, in plain language, before you book.",
    },
  ],
  closeTitle: "See the trek before you book",
  closeBody:
    "Every trek page shows the day-by-day itinerary, a 3D terrain view, the altitude profile, what is included and what is not, and how to prepare. No surprises at altitude, and none in the price.",
};

await db.collection("settings").updateOne(
  { _id: "site" },
  {
    $set: {
      home: homeCopy,
      weatherAttribution: "Weather data by MET Norway (CC BY 4.0)",
      previewNotice: false,
      updatedAt: now,
    },
  },
  { upsert: true },
);
console.log("updated settings.home");

// 2. Gateways
const gateways = [
  {
    slug: "kathmandu",
    summary:
      "Two of our four treks start in Kathmandu. Everest Base Camp begins with the mountain flight to Lukla, and Langtang Valley is a drive away - no internal flight needed. If you are arriving in Nepal through Kathmandu and want to start trekking straight away, start here.",
  },
  {
    slug: "pokhara",
    summary:
      "Pokhara, at about 822 m on Phewa Lake, is the natural base for the Annapurna region. Both of our Pokhara treks start here - Annapurna Base Camp and the short Ghorepani Poon Hill trek - so you can be on the trail without returning to Kathmandu first.",
  },
];

for (const g of gateways) {
  const res = await db.collection("gateways").updateOne(
    { slug: g.slug },
    { $set: { summary: g.summary, updatedAt: now } },
  );
  console.log(`gateway ${g.slug}: matched=${res.matchedCount}`);
}

// 3. Treks (keeps itineraries, inclusions, exclusions, permits, photos intact)
const trekUpdates = [
  {
    slug: "ghorepani-poon-hill-trek",
    durationDays: 5,
    basePrice: 520,
    maxAltitudeM: 3210,
    difficulty: "moderate",
    walkingHoursMin: 3,
    walkingHoursMax: 7,
    summary:
      "In five days from Pokhara you climb through rhododendron forest and Gurung villages to Poon Hill for a sunrise panorama over Dhaulagiri, Annapurna I and Machhapuchhre.",
    overview:
      "The best short trek in Nepal. In five days from Pokhara you climb through rhododendron forest and Gurung villages to Poon Hill, for a sunrise panorama that takes in Dhaulagiri, Annapurna I and Machhapuchhre. Moderate walking, comfortable teahouses, and a high point of 3,210 m make this the right first Himalayan trek - and a perfect add-on to a longer Nepal trip.",
    travellerProfile: "First-time trekkers, short holidays, photographers.",
    highlights: [
      "Sunrise from Poon Hill (3,210 m)",
      "Rhododendron forests",
      "Gurung villages",
      "Views of Dhaulagiri, Annapurna and Machhapuchhre",
      "Only 5 days, starting and ending in Pokhara",
    ],
    sample: false,
  },
  {
    slug: "everest-base-camp-trek",
    durationDays: 14,
    basePrice: 1650,
    maxAltitudeM: 5644,
    difficulty: "strenuous",
    walkingHoursMin: 5,
    walkingHoursMax: 8,
    summary:
      "Fourteen days into the heart of the Khumbu through Namche Bazaar and Tengboche to Everest Base Camp (5,364 m) and Kala Patthar (5,644 m).",
    overview:
      "Fourteen days into the heart of the Khumbu, following the classic trail through Namche Bazaar and Tengboche to Everest Base Camp (5,364 m) and the viewpoint of Kala Patthar (5,644 m). This is a strenuous, high-altitude trek that rewards proper preparation - our itinerary builds in acclimatisation, and our trek pages show you the altitude profile before you book so you know exactly what each day asks of you.",
    travellerProfile: "Experienced walkers with good fitness and a long-held goal.",
    highlights: [
      "Everest Base Camp",
      "Kala Patthar at sunrise",
      "Namche Bazaar",
      "Tengboche monastery",
      "Sherpa culture in the Khumbu",
    ],
    sample: false,
  },
  {
    slug: "annapurna-base-camp-trek",
    durationDays: 10,
    basePrice: 980,
    maxAltitudeM: 4130,
    difficulty: "challenging",
    walkingHoursMin: 4,
    walkingHoursMax: 7,
    summary:
      "Ten days from Pokhara through terraced farmland and bamboo forest into the Annapurna Sanctuary at 4,130 m, ringed by 7,000 m peaks.",
    overview:
      "Ten days from Pokhara into the Annapurna Sanctuary - a natural amphitheatre ringed by 7,000 m peaks. You walk through terraced farmland and bamboo forest, past Machhapuchhre Base Camp, and finish standing at Annapurna Base Camp (4,130 m) with Annapurna I above you. Challenging, varied, and the most complete mountain experience you can fit into ten days.",
    travellerProfile: "Fit walkers who want high mountains without the altitude of Everest.",
    highlights: [
      "The Annapurna Sanctuary",
      "Annapurna I and Machhapuchhre",
      "Terraced villages and bamboo forest",
      "Natural hot springs on the descent (route permitting)",
    ],
    sample: false,
  },
  {
    slug: "langtang-valley-trek",
    durationDays: 8,
    basePrice: 690,
    maxAltitudeM: 4773,
    difficulty: "moderate",
    walkingHoursMin: 3,
    walkingHoursMax: 7,
    summary:
      "The closest great trek to Kathmandu: eight days up the Langtang Valley through rebuilt Tamang villages to Kyanjin Gompa and Kyanjin Ri (4,773 m).",
    overview:
      'The closest great trek to Kathmandu. Eight days up the Langtang Valley - the "valley of glaciers" - through Tamang villages rebuilt after the 2015 earthquake, to Kyanjin Gompa and the viewpoint of Kyanjin Ri (4,773 m). Moderate walking, rich culture, and big mountain scenery without a flight or a long drive to the trailhead.',
    travellerProfile: "Walkers short on time who still want a real high-valley trek and living culture.",
    highlights: [
      "Kyanjin Gompa and Kyanjin Ri",
      "Tamang culture and hospitality",
      "Langtang Lirung views",
      "Closest major trek to Kathmandu",
    ],
    sample: false,
  },
];

for (const { slug, ...fields } of trekUpdates) {
  const res = await db.collection("treks").updateOne(
    { slug },
    { $set: { ...fields, updatedAt: now } },
  );
  console.log(`trek ${slug}: matched=${res.matchedCount}`);
}

// 4. Optional Experiences
const experienceUpdates = [
  {
    slug: "bandipur-heritage-night",
    location: "Bandipur, Tanahun",
    durationNights: 1,
    price: 85,
    summary:
      "A night in Bandipur, the preserved Newari hill town between Kathmandu and Pokhara - traffic-free main street, traditional architecture, and Himalayan views from the ridge. An easy, cultural pause before or after your trek.",
    description:
      "A night in Bandipur, the preserved Newari hill town between Kathmandu and Pokhara - traffic-free main street, traditional architecture, and Himalayan views from the ridge. An easy, cultural pause before or after your trek.\n\nThe experience adds one night in a Bandipur guesthouse and routes your road transfer via Bandipur.",
    sample: false,
  },
  {
    slug: "chitwan-wildlife-stay",
    location: "Sauraha, Chitwan",
    durationNights: 2,
    price: 240,
    summary:
      "Two nights in Sauraha, gateway to Chitwan National Park - Nepal's lowland jungle, home to one-horned rhino, gharial and, with luck, Bengal tiger. The complete contrast to the mountains: warm, green and slow.",
    description:
      "Two nights in Sauraha, gateway to Chitwan National Park - Nepal's lowland jungle, home to one-horned rhino, gharial and, with luck, Bengal tiger. The complete contrast to the mountains: warm, green and slow.\n\nIncludes guided park activities and road transfers back to Kathmandu or Pokhara.",
    sample: false,
  },
];

for (const { slug, ...fields } of experienceUpdates) {
  const res = await db.collection("experiences").updateOne(
    { slug },
    { $set: { ...fields, updatedAt: now } },
  );
  console.log(`experience ${slug}: matched=${res.matchedCount}`);
}

// 5. About page (kept as draft until company registration & team details are confirmed)
await db.collection("pages").updateOne(
  { slug: "about" },
  {
    $set: {
      title: "About Pala Trekking",
      draft: true,
      seoDescription:
        "Pala Trekking is a small trekking company based in Nepal running four treks from Kathmandu and Pokhara.",
      body: [
        "Pala Trekking is a small trekking company based in Nepal. We run four treks - Everest Base Camp, Langtang Valley, Annapurna Base Camp and Ghorepani Poon Hill - from Kathmandu and Pokhara, and we built this website on one principle: show everything before you book.",
        "Full prices, full itineraries, altitude profiles, live departure numbers, and the cancellation policy in plain language. We are connected with Himalayan Yogini, and we bring the same approach - small groups, honest planning, and care for the mountains and the people who live in them.",
        "## Company details pending",
        "Founding story, owner/director details, team, company registration and tourism licence numbers will be published here once confirmed.",
      ].join("\n\n"),
      updatedAt: now,
    },
  },
  { upsert: true },
);
console.log("updated pages/about");

// 6. FAQs - replace with the 10 real Q&As across 5 categories
const realFaqs = [
  {
    category: "Booking",
    order: 1,
    published: true,
    question: "Is a booking request a confirmed booking?",
    answer:
      "No. Sending a request reserves nothing and takes no payment. We check the departure and confirm with you directly; only then is your place booked.",
  },
  {
    category: "Booking",
    order: 2,
    published: true,
    question: "When and how do I pay?",
    answer:
      "No payment is taken online when you send a booking request. Once we confirm availability for your departure, we will send payment terms and instructions directly by email.",
  },
  {
    category: "Booking",
    order: 3,
    published: true,
    question: "How big are the groups?",
    answer:
      "The departure board shows booked and remaining places for every date, so you can see the group size before you request.",
  },
  {
    category: "Departures",
    order: 1,
    published: true,
    question: 'What does "confirmed" and "forming" mean?',
    answer:
      "Confirmed means the departure will run. Forming means it runs once minimum numbers are reached; we will tell you before you commit if a forming date does not reach its minimum.",
  },
  {
    category: "Prices",
    order: 1,
    published: true,
    question: "Is the price I see the full price?",
    answer:
      "The price beside each trek is the trek price in its base currency. Each trek page lists exactly what is included and not included. Other currencies shown are estimates.",
  },
  {
    category: "Prices",
    order: 2,
    published: true,
    question: "What is not included?",
    answer:
      'International flights, Nepal visa, travel insurance, personal expenses and items listed under "Not included" on your trek page.',
  },
  {
    category: "Weather & safety",
    order: 1,
    published: true,
    question: "What happens if weather delays the trek?",
    answer:
      "Mountain weather, especially flights to Lukla, can delay an itinerary. We build in flexibility where we can; see the Cancellation Policy for how weather changes are handled.",
  },
  {
    category: "Weather & safety",
    order: 2,
    published: true,
    question: "Do I need travel insurance?",
    answer:
      "Yes - insurance covering high-altitude trekking and helicopter evacuation is essential for our treks, and mandatory for Everest Base Camp.",
  },
  {
    category: "Preparation",
    order: 1,
    published: true,
    question: "How fit do I need to be?",
    answer:
      "Each trek page states difficulty and daily walking hours honestly. Poon Hill is moderate; Everest Base Camp is strenuous and needs prior multi-day walking fitness.",
  },
  {
    category: "Preparation",
    order: 2,
    published: true,
    question: "What permits are included?",
    answer:
      'National park and local permits required for your route are arranged by us where listed under "Included" on your trek page.',
  },
];

await db.collection("faqs").deleteMany({});
await db.collection("faqs").insertMany(realFaqs.map((f) => ({ ...f, updatedAt: now })));
console.log(`replaced faqs (${realFaqs.length} items)`);

await client.close();
console.log("done - real content seeded successfully");
