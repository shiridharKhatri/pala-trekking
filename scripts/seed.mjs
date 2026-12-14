// Seed the Pala Trekking database with SAMPLE content.
//
//   npm run seed            -> inserts only into empty collections
//   npm run seed -- --reset -> drops catalogue/content collections first (never bookings unless --all)
//
// Every commercial value here (prices, dates, capacities, exchange rates) is a
// placeholder and is stored with `sample: true`. Route structure, altitudes and
// coordinates are approximate publicly documented figures and MUST be verified
// by Pala Trekking before launch. Nothing here is a company credential.

import { MongoClient, ObjectId } from "mongodb";
import { readFileSync, existsSync } from "node:fs";
import { scryptSync, randomBytes } from "node:crypto";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const RESET = process.argv.includes("--reset");
const ALL = process.argv.includes("--all");
const client = await new MongoClient(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017").connect();
const db = client.db(process.env.MONGODB_DB ?? "palatrek");
const now = new Date();
const credits = JSON.parse(readFileSync("public/media/photos/credits.json", "utf8"));

function photo(key, alt, caption) {
  const c = credits[key];
  return {
    src: `/media/photos/${key}.jpg`,
    alt,
    caption: caption ?? "",
    credit: c ? `${c.author}, ${c.license}, via Wikimedia Commons` : "",
  };
}

export function hashPassword(pw) {
  const salt = randomBytes(16);
  const hash = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString("base64")}$${hash.toString("base64")}`;
}

const catalogue = ["gateways", "regions", "treks", "stayPoints", "experiences", "departures", "advisories", "settings", "pages", "faqs"];
if (RESET) {
  for (const c of catalogue) await db.collection(c).deleteMany({});
  if (ALL) for (const c of ["bookings", "inquiries", "audit"]) await db.collection(c).deleteMany({});
  console.log("reset", ALL ? "(including bookings)" : "");
}

async function empty(name) {
  return (await db.collection(name).countDocuments()) === 0;
}

// ---------------------------------------------------------------- indexes --
await db.collection("treks").createIndex({ slug: 1 }, { unique: true });
await db.collection("treks").createIndex({ status: 1, gateway: 1 });
await db.collection("regions").createIndex({ slug: 1 }, { unique: true });
await db.collection("experiences").createIndex({ slug: 1 }, { unique: true });
await db.collection("departures").createIndex({ trekId: 1, startDate: 1 });
await db.collection("bookings").createIndex({ ref: 1 }, { unique: true });
await db.collection("bookings").createIndex({ departureId: 1, status: 1 });
await db.collection("users").createIndex({ email: 1 }, { unique: true });
await db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
await db.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true });
await db.collection("pages").createIndex({ slug: 1 }, { unique: true });
await db.collection("loginAttempts").createIndex({ at: 1 }, { expireAfterSeconds: 900 });
await db.collection("loginAttempts").createIndex({ email: 1, at: 1 });
await db.collection("submissionLog").createIndex({ at: 1 }, { expireAfterSeconds: 7200 });
await db.collection("audit").createIndex({ at: -1 });

if (!(await empty("treks"))) {
  console.log("treks already present; run with --reset to replace sample content");
} else {
  // ------------------------------------------------------------- gateways --
  await db.collection("gateways").insertMany([
    { slug: "kathmandu", name: "Kathmandu", elevationM: 1400, order: 1,
      summary: "Two of our four treks start in Kathmandu. Everest Base Camp begins with the mountain flight to Lukla, and Langtang Valley is a drive away - no internal flight needed. If you are arriving in Nepal through Kathmandu and want to start trekking straight away, start here.",
      image: photo("boudha", "The white dome and gilded spire of Boudhanath Stupa in Kathmandu under a grey sky", "Boudhanath, Kathmandu") },
    { slug: "pokhara", name: "Pokhara", elevationM: 822, order: 2,
      summary: "Pokhara, at about 822 m on Phewa Lake, is the natural base for the Annapurna region. Both of our Pokhara treks start here - Annapurna Base Camp and the short Ghorepani Poon Hill trek - so you can be on the trail without returning to Kathmandu first.",
      image: photo("phewa", "Phewa Lake in Pokhara with forested hills and snow peaks behind", "Phewa Lake, Pokhara") },
  ]);

  // -------------------------------------------------------------- regions --
  const R = {
    everest: new ObjectId(), langtang: new ObjectId(), annapurna: new ObjectId(),
  };
  await db.collection("regions").insertMany([
    { _id: R.everest, slug: "everest", name: "Everest (Khumbu)", gateway: "kathmandu", status: "published", order: 1,
      summary: "High Sherpa villages, monasteries and glacial valleys beneath Everest, Lhotse and Ama Dablam.",
      image: photo("ama-dablam-range", "Ama Dablam rising above a glacial valley in the Khumbu region", "Ama Dablam, Khumbu") },
    { _id: R.langtang, slug: "langtang", name: "Langtang", gateway: "kathmandu", status: "published", order: 2,
      summary: "A glacial valley north of Kathmandu, reached by road, with Tamang villages and high viewpoints.",
      image: photo("langtang", "Snow-dusted slopes of the Langtang valley under a clear blue sky", "Langtang valley") },
    { _id: R.annapurna, slug: "annapurna", name: "Annapurna", gateway: "pokhara", status: "published", order: 3,
      summary: "Rhododendron forest, Gurung villages and the amphitheatre of the Annapurna Sanctuary.",
      image: photo("abc-moditse", "Trail through golden grass toward the snow faces of the Annapurna Sanctuary", "Annapurna Sanctuary") },
  ]);

  // ---------------------------------------------------------- stay points --
  const high = "Main trekking seasons are autumn (October to November) and spring (March to May). At this altitude nights are cold for most of the year and below freezing in winter. Snow can close high trails between December and February.";
  const mid = "Main trekking seasons are autumn (October to November) and spring (March to May). The monsoon (June to September) brings daily rain, cloud and leeches on forest trails.";
  const city = "Warm days in spring and autumn; the monsoon runs roughly June to September.";
  const SP = {};
  const sp = (key, name, lat, lon, elevationM, regionId, guidance) => {
    SP[key] = new ObjectId();
    return { _id: SP[key], name, lat, lon, elevationM, regionId, weatherEnabled: true, seasonalGuidance: guidance, sample: true };
  };
  await db.collection("stayPoints").insertMany([
    sp("ktm", "Kathmandu", 27.7172, 85.324, 1400, null, city),
    sp("pkr", "Pokhara", 28.2096, 83.9856, 822, null, city),
    sp("phakding", "Phakding", 27.7397, 86.713, 2610, R.everest, mid),
    sp("namche", "Namche Bazaar", 27.8048, 86.7144, 3440, R.everest, high),
    sp("tengboche", "Tengboche", 27.8362, 86.764, 3867, R.everest, high),
    sp("dingboche", "Dingboche", 27.8923, 86.8314, 4410, R.everest, high),
    sp("lobuche", "Lobuche", 27.9483, 86.8103, 4940, R.everest, high),
    sp("gorakshep", "Gorak Shep", 27.9806, 86.829, 5164, R.everest, high),
    sp("pheriche", "Pheriche", 27.895, 86.8195, 4371, R.everest, high),
    sp("lukla", "Lukla", 27.6869, 86.7314, 2860, R.everest, mid),
    sp("ghandruk", "Ghandruk", 28.376, 83.807, 1940, R.annapurna, mid),
    sp("chhomrong", "Chhomrong", 28.416, 83.819, 2170, R.annapurna, mid),
    sp("bamboo", "Bamboo", 28.458, 83.835, 2310, R.annapurna, mid),
    sp("deurali", "Deurali", 28.492, 83.864, 3230, R.annapurna, high),
    sp("abc", "Annapurna Base Camp", 28.5306, 83.878, 4130, R.annapurna, high),
    sp("jhinu", "Jhinu Danda", 28.402, 83.824, 1780, R.annapurna, mid),
    sp("ulleri", "Ulleri", 28.354, 83.73, 2020, R.annapurna, mid),
    sp("ghorepani", "Ghorepani", 28.4, 83.7, 2860, R.annapurna, mid),
    sp("tadapani", "Tadapani", 28.3953, 83.7922, 2630, R.annapurna, mid),
    sp("syabru", "Syabrubesi", 28.16, 85.345, 1460, R.langtang, mid),
    sp("lamahotel", "Lama Hotel", 28.1647, 85.4278, 2480, R.langtang, mid),
    sp("langtangv", "Langtang village", 28.214, 85.518, 3430, R.langtang, high),
    sp("kyanjin", "Kyanjin Gompa", 28.211, 85.563, 3870, R.langtang, high),
  ]);

  const day = (d, start, destination, activities, distanceKm, walkingHours, elevationM, stay) => ({
    day: d, start, destination, activities, distanceKm, walkingHours, elevationM, stayPointId: stay ? SP[stay].toHexString() : null,
  });

  const sharedLogistics = {
    accommodation: "Hotel in the gateway city on arrival and departure nights; locally run teahouse lodges on the trail, usually twin rooms with shared bathrooms.",
    meals: "Breakfast in the gateway city. Breakfast, lunch and dinner on trek days, chosen from the teahouse menu.",
    guidePorter: "A licensed English-speaking trekking guide throughout. One porter for every two trekkers, carrying up to an agreed weight limit.",
    supplements: "Single room supplement on request where lodges allow. Optional experiences can be added during booking at a fixed stated price.",
    cancellation: "Cancellation conditions are set out in the Cancellation Policy and confirmed in writing with your booking.",
    safety: "Your guide sets the pace and may change or end the day's walk for safety. Weather shown on this site is information, not a statement that a route is safe or open.",
    insurance: "Travel insurance that covers trekking at the maximum altitude of this route and helicopter evacuation is required.",
    packing: ["Broken-in waterproof trekking boots", "Down jacket and warm layers", "Sleeping bag rated for the coldest night on the route", "Rain shell and trekking poles", "Headtorch, sun hat, sunglasses and sunscreen", "Water bottles and purification tablets", "Personal first-aid kit and any prescribed medication"],
  };

  const T = { ebc: new ObjectId(), abc: new ObjectId(), poon: new ObjectId(), langtang: new ObjectId() };
  const treks = [
    {
      _id: T.ebc, slug: "everest-base-camp-trek", name: "Everest Base Camp Trek", status: "published", featured: true, sample: true,
      regionId: R.everest.toHexString(), gateway: "kathmandu",
      pickupPoint: "Hotel in Kathmandu (Thamel area)", trailhead: "Lukla", destination: "Everest Base Camp and Kala Patthar",
      endingPoint: "Lukla", returnCity: "Kathmandu",
      durationDays: 14, difficulty: "strenuous", maxAltitudeM: 5644, bestSeason: "Mar to May, Oct to Nov",
      walkingHoursMin: 5, walkingHoursMax: 8, basePrice: 1650,
      summary: "Fourteen days into the heart of the Khumbu through Namche Bazaar and Tengboche to Everest Base Camp (5,364 m) and Kala Patthar (5,644 m).",
      overview: "Fourteen days into the heart of the Khumbu, following the classic trail through Namche Bazaar and Tengboche to Everest Base Camp (5,364 m) and the viewpoint of Kala Patthar (5,644 m). This is a strenuous, high-altitude trek that rewards proper preparation - our itinerary builds in acclimatisation, and our trek pages show you the altitude profile before you book so you know exactly what each day asks of you.",
      highlights: ["Everest Base Camp", "Kala Patthar at sunrise", "Namche Bazaar", "Tengboche monastery", "Sherpa culture in the Khumbu"],
      fitness: "Good aerobic fitness and experience of multi-day hill walking. Several days exceed 4,000 m, where effort feels much harder than at sea level.",
      travellerProfile: "Experienced walkers with good fitness and a long-held goal.",
      itinerary: [
        day(1, "Kathmandu airport", "Kathmandu", "Arrival, transfer to hotel and trek briefing.", null, "", 1400, "ktm"),
        day(2, "Kathmandu", "Phakding", "Morning flight to Lukla, then a gentle descent along the Dudh Koshi. Flights may operate from Ramechhap (Manthali) in peak seasons.", 8, "3 to 4 h", 2610, "phakding"),
        day(3, "Phakding", "Namche Bazaar", "Cross suspension bridges and enter Sagarmatha National Park, then the long climb to Namche.", 10, "5 to 6 h", 3440, "namche"),
        day(4, "Namche Bazaar", "Namche Bazaar", "Acclimatisation day with a short hike above the village and a return to sleep low.", 5, "3 to 4 h", 3440, "namche"),
        day(5, "Namche Bazaar", "Tengboche", "Contour high above the river with views of Ama Dablam, descend to the river, then climb to the monastery.", 10, "5 to 6 h", 3867, "tengboche"),
        day(6, "Tengboche", "Dingboche", "Through Pangboche into the Imja valley.", 11, "5 to 6 h", 4410, "dingboche"),
        day(7, "Dingboche", "Dingboche", "Acclimatisation day with a hike up the ridge above the village.", 5, "3 to 4 h", 4410, "dingboche"),
        day(8, "Dingboche", "Lobuche", "Past the memorials at Thukla to Lobuche below the Khumbu Glacier moraine.", 8, "5 to 6 h", 4940, "lobuche"),
        day(9, "Lobuche", "Gorak Shep", "Walk to Gorak Shep, then on to Everest Base Camp and back.", 13, "7 to 8 h", 5164, "gorakshep"),
        day(10, "Gorak Shep", "Pheriche", "Early climb of Kala Patthar for sunrise, then descend to Pheriche.", 13, "7 to 8 h", 4371, "pheriche"),
        day(11, "Pheriche", "Namche Bazaar", "Descend through Pangboche and Tengboche.", 15, "6 to 7 h", 3440, "namche"),
        day(12, "Namche Bazaar", "Lukla", "Final day on foot, back down the Dudh Koshi to Lukla.", 13, "6 to 7 h", 2860, "lukla"),
        day(13, "Lukla", "Kathmandu", "Flight to Kathmandu. Spare time in case of weather delays.", null, "", 1400, "ktm"),
        day(14, "Kathmandu", "Departure", "Transfer to the airport.", null, "", 1400, null),
      ],
      ...sharedLogistics,
      transport: "Airport transfers in Kathmandu. Return flights Kathmandu (or Ramechhap) to Lukla.",
      inclusions: ["Airport transfers", "Two nights in Kathmandu with breakfast", "Teahouse accommodation on trek", "Three meals a day on trek", "Licensed guide and porter service", "Kathmandu to Lukla return flights", "National park and local area permits"],
      exclusions: ["International flights and Nepal visa", "Travel insurance", "Lunch and dinner in Kathmandu", "Hot showers, charging and Wi-Fi in lodges", "Drinks and snacks", "Tips for guide and porter"],
      altitudeInfo: "The route reaches 5,644 m at Kala Patthar. Two acclimatisation days are built in. Your guide will descend with anyone showing signs of altitude sickness.",
      permits: "Sagarmatha National Park entry permit and Khumbu Pasang Lhamu Rural Municipality permit, arranged by Pala Trekking.",
      heroImage: photo("everest-trail", "Everest's summit pyramid lit orange at sunset above snowfields on the trail to base camp", "On the trail to Everest Base Camp"),
      gallery: [
        photo("namche", "Namche Bazaar's terraced village of coloured roofs on a hillside", "Namche Bazaar"),
        photo("tengboche", "The carved entrance gate of Tengboche Monastery", "Tengboche Monastery"),
        photo("trekkers-khumbu", "A line of trekkers standing on a rocky ridge in the Khumbu", "Trekkers in the Khumbu"),
        photo("mountain-pass", "Prayer flags over a rocky pass with snow peaks behind", "A high pass on the trail"),
      ],
      seoTitle: "Everest Base Camp Trek, 14 days from Kathmandu",
      seoDescription: "14-day Everest Base Camp trek from Kathmandu via Lukla, Namche and Tengboche, with Kala Patthar. Itinerary, altitude, weather and departures.",
    },
    {
      _id: T.abc, slug: "annapurna-base-camp-trek", name: "Annapurna Base Camp Trek", status: "published", featured: true, sample: true,
      regionId: R.annapurna.toHexString(), gateway: "pokhara",
      pickupPoint: "Hotel in Pokhara (Lakeside)", trailhead: "Kimche, near Ghandruk", destination: "Annapurna Base Camp",
      endingPoint: "Jhinu Danda / Siwai", returnCity: "Pokhara",
      durationDays: 10, difficulty: "challenging", maxAltitudeM: 4130, bestSeason: "Mar to May, Oct to Nov",
      walkingHoursMin: 4, walkingHoursMax: 7, basePrice: 980,
      summary: "Ten days from Pokhara through terraced farmland and bamboo forest into the Annapurna Sanctuary at 4,130 m, ringed by 7,000 m peaks.",
      overview: "Ten days from Pokhara into the Annapurna Sanctuary - a natural amphitheatre ringed by 7,000 m peaks. You walk through terraced farmland and bamboo forest, past Machhapuchhre Base Camp, and finish standing at Annapurna Base Camp (4,130 m) with Annapurna I above you. Challenging, varied, and the most complete mountain experience you can fit into ten days.",
      highlights: ["The Annapurna Sanctuary", "Annapurna I and Machhapuchhre", "Terraced villages and bamboo forest", "Natural hot springs on the descent (route permitting)"],
      fitness: "Regular hill walking fitness. The route has long stone staircases, especially around Chhomrong.",
      travellerProfile: "Fit walkers who want high mountains without the altitude of Everest.",
      itinerary: [
        day(1, "Pokhara", "Pokhara", "Arrival in Pokhara and trek briefing.", null, "", 822, "pkr"),
        day(2, "Pokhara", "Ghandruk", "Drive to Kimche and walk up to Ghandruk.", 6, "3 to 4 h", 1940, "ghandruk"),
        day(3, "Ghandruk", "Chhomrong", "Over Komrong Danda and down to Chhomrong.", 10, "5 to 6 h", 2170, "chhomrong"),
        day(4, "Chhomrong", "Bamboo", "Down the stone stairs, across the river and up through forest.", 8, "5 h", 2310, "bamboo"),
        day(5, "Bamboo", "Deurali", "Through Dovan and Himalaya along the Modi Khola.", 9, "5 h", 3230, "deurali"),
        day(6, "Deurali", "Annapurna Base Camp", "Through Machhapuchhre Base Camp into the Sanctuary.", 7, "4 to 5 h", 4130, "abc"),
        day(7, "Annapurna Base Camp", "Bamboo", "Sunrise at base camp, then a long descent.", 16, "6 to 7 h", 2310, "bamboo"),
        day(8, "Bamboo", "Jhinu Danda", "Back through Chhomrong and down to the hot springs.", 10, "5 h", 1780, "jhinu"),
        day(9, "Jhinu Danda", "Pokhara", "Walk to Siwai and drive back to Pokhara.", 5, "2 to 3 h", 822, "pkr"),
        day(10, "Pokhara", "Departure", "Transfer onward.", null, "", 822, null),
      ],
      ...sharedLogistics,
      transport: "Private vehicle between Pokhara and the trailheads.",
      inclusions: ["Pokhara hotel nights with breakfast", "Teahouse accommodation on trek", "Three meals a day on trek", "Licensed guide and porter service", "Trailhead transfers from Pokhara", "Annapurna Conservation Area permit and TIMS card where required"],
      exclusions: ["Travel to Pokhara", "Travel insurance", "Lunch and dinner in Pokhara", "Hot showers, charging and Wi-Fi in lodges", "Drinks and snacks", "Tips for guide and porter"],
      altitudeInfo: "The highest night is at 4,130 m. The ascent is gradual, but report headaches, nausea or breathlessness at rest to your guide.",
      permits: "Annapurna Conservation Area Project (ACAP) permit, arranged by Pala Trekking.",
      heroImage: photo("abc-snow", "Snow-covered lodges at Annapurna Base Camp beneath the south face of Annapurna", "Annapurna Base Camp"),
      gallery: [
        photo("machapuchare", "Machhapuchhre's fishtail summit glowing at sunset", "Machhapuchhre from Pokhara"),
        photo("abc-moditse", "Golden grass and a trail leading into the Annapurna Sanctuary", "Entering the Sanctuary"),
        photo("ghandruk", "Clouds filling the valleys below the Annapurna range seen from Ghandruk", "View from Ghandruk"),
      ],
      seoTitle: "Annapurna Base Camp Trek, 10 days from Pokhara",
      seoDescription: "10-day Annapurna Base Camp trek from Pokhara through Ghandruk and Chhomrong. Daily stages, altitude, stay-point weather and departures.",
    },
    {
      _id: T.poon, slug: "ghorepani-poon-hill-trek", name: "Ghorepani Poon Hill Trek", status: "published", featured: true, sample: true,
      regionId: R.annapurna.toHexString(), gateway: "pokhara",
      pickupPoint: "Hotel in Pokhara (Lakeside)", trailhead: "Nayapul", destination: "Poon Hill viewpoint",
      endingPoint: "Ghandruk", returnCity: "Pokhara",
      durationDays: 5, difficulty: "moderate", maxAltitudeM: 3210, bestSeason: "Mar to May, Oct to Dec",
      walkingHoursMin: 3, walkingHoursMax: 7, basePrice: 520,
      summary: "In five days from Pokhara you climb through rhododendron forest and Gurung villages to Poon Hill for a sunrise panorama over Dhaulagiri, Annapurna I and Machhapuchhre.",
      overview: "The best short trek in Nepal. In five days from Pokhara you climb through rhododendron forest and Gurung villages to Poon Hill, for a sunrise panorama that takes in Dhaulagiri, Annapurna I and Machhapuchhre. Moderate walking, comfortable teahouses, and a high point of 3,210 m make this the right first Himalayan trek - and a perfect add-on to a longer Nepal trip.",
      highlights: ["Sunrise from Poon Hill (3,210 m)", "Rhododendron forests", "Gurung villages", "Views of Dhaulagiri, Annapurna and Machhapuchhre", "Only 5 days, starting and ending in Pokhara"],
      fitness: "Moderate fitness. Expect long staircases on day one.",
      travellerProfile: "First-time trekkers, short holidays, photographers.",
      itinerary: [
        day(1, "Pokhara", "Ulleri", "Drive to Nayapul and climb through Tikhedhunga to Ulleri.", 10, "5 to 6 h", 2020, "ulleri"),
        day(2, "Ulleri", "Ghorepani", "Through forest to the ridge village of Ghorepani.", 7, "4 to 5 h", 2860, "ghorepani"),
        day(3, "Ghorepani", "Tadapani", "Pre-dawn walk to Poon Hill (about 3,210 m), breakfast, then along the ridge to Tadapani.", 11, "6 h", 2630, "tadapani"),
        day(4, "Tadapani", "Ghandruk", "Downhill through forest to Ghandruk.", 6, "3 to 4 h", 1940, "ghandruk"),
        day(5, "Ghandruk", "Pokhara", "Short walk to the road and drive to Pokhara.", 4, "2 h", 822, null),
      ],
      ...sharedLogistics,
      transport: "Private vehicle between Pokhara and the trailheads.",
      inclusions: ["Teahouse accommodation on trek", "Three meals a day on trek", "Licensed guide and porter service", "Trailhead transfers from Pokhara", "Annapurna Conservation Area permit"],
      exclusions: ["Accommodation in Pokhara", "Travel insurance", "Hot showers, charging and Wi-Fi in lodges", "Drinks and snacks", "Tips for guide and porter"],
      altitudeInfo: "The highest point is Poon Hill at about 3,210 m and the highest night is at Ghorepani. Altitude sickness is uncommon at these heights but possible.",
      permits: "Annapurna Conservation Area Project (ACAP) permit, arranged by Pala Trekking.",
      heroImage: photo("poon-hill", "Annapurna South and Hiunchuli above pine forest in clear morning light", "Morning above Ghorepani"),
      gallery: [
        photo("dhaulagiri", "Dhaulagiri behind prayer flags and a painted stupa", "Dhaulagiri"),
        photo("ghandruk", "Cloud-filled valleys below the Annapurna range from Ghandruk", "Ghandruk"),
      ],
      seoTitle: "Ghorepani Poon Hill Trek, 5 days from Pokhara",
      seoDescription: "5-day Poon Hill trek from Pokhara: Ulleri, Ghorepani, Poon Hill sunrise, Tadapani and Ghandruk. Itinerary, weather and departures.",
    },
    {
      _id: T.langtang, slug: "langtang-valley-trek", name: "Langtang Valley Trek", status: "published", featured: true, sample: true,
      regionId: R.langtang.toHexString(), gateway: "kathmandu",
      pickupPoint: "Hotel in Kathmandu (Thamel area)", trailhead: "Syabrubesi", destination: "Kyanjin Gompa and Kyanjin Ri",
      endingPoint: "Syabrubesi", returnCity: "Kathmandu",
      durationDays: 8, difficulty: "moderate", maxAltitudeM: 4773, bestSeason: "Mar to May, Oct to Nov",
      walkingHoursMin: 3, walkingHoursMax: 7, basePrice: 690,
      summary: "The closest great trek to Kathmandu: eight days up the Langtang Valley through rebuilt Tamang villages to Kyanjin Gompa and Kyanjin Ri (4,773 m).",
      overview: "The closest great trek to Kathmandu. Eight days up the Langtang Valley - the \"valley of glaciers\" - through Tamang villages rebuilt after the 2015 earthquake, to Kyanjin Gompa and the viewpoint of Kyanjin Ri (4,773 m). Moderate walking, rich culture, and big mountain scenery without a flight or a long drive to the trailhead.",
      highlights: ["Kyanjin Gompa and Kyanjin Ri", "Tamang culture and hospitality", "Langtang Lirung views", "Closest major trek to Kathmandu"],
      fitness: "Moderate fitness. The Kyanjin Ri climb is steep and optional.",
      travellerProfile: "Walkers short on time who still want a real high-valley trek and living culture.",
      itinerary: [
        day(1, "Kathmandu", "Syabrubesi", "Long drive north via Dhunche.", null, "7 to 8 h drive", 1460, "syabru"),
        day(2, "Syabrubesi", "Lama Hotel", "Along the Langtang Khola through forest.", 11, "6 h", 2480, "lamahotel"),
        day(3, "Lama Hotel", "Langtang village", "The valley widens above Ghoda Tabela.", 13, "6 h", 3430, "langtangv"),
        day(4, "Langtang village", "Kyanjin Gompa", "Past mani walls and yak pastures.", 7, "3 to 4 h", 3870, "kyanjin"),
        day(5, "Kyanjin Gompa", "Kyanjin Gompa", "Acclimatisation and optional climb of Kyanjin Ri.", 6, "4 to 5 h", 3870, "kyanjin"),
        day(6, "Kyanjin Gompa", "Lama Hotel", "Return down the valley.", 20, "6 to 7 h", 2480, "lamahotel"),
        day(7, "Lama Hotel", "Syabrubesi", "Final day on foot.", 11, "5 h", 1460, "syabru"),
        day(8, "Syabrubesi", "Kathmandu", "Drive back to Kathmandu.", null, "7 to 8 h drive", 1400, null),
      ],
      ...sharedLogistics,
      transport: "Private vehicle or shared jeep between Kathmandu and Syabrubesi.",
      inclusions: ["Teahouse accommodation on trek", "Three meals a day on trek", "Licensed guide and porter service", "Return road transport from Kathmandu", "Langtang National Park permit"],
      exclusions: ["Accommodation in Kathmandu", "Travel insurance", "Hot showers, charging and Wi-Fi in lodges", "Drinks and snacks", "Tips for guide and porter"],
      altitudeInfo: "The highest night is at Kyanjin Gompa (3,870 m). Kyanjin Ri reaches about 4,773 m and is optional.",
      permits: "Langtang National Park entry permit, arranged by Pala Trekking.",
      heroImage: photo("langtang", "Snow-dusted mountainside in the Langtang valley under a deep blue sky", "Upper Langtang valley"),
      gallery: [photo("langtang-chorten", "A chorten on a hillside with misty snow peaks behind in Langtang", "Chorten, Langtang valley")],
      seoTitle: "Langtang Valley Trek, 8 days from Kathmandu",
      seoDescription: "8-day Langtang Valley trek from Kathmandu by road to Kyanjin Gompa. Itinerary, altitude profile, weather at each stop and departures.",
    },
  ].map((t) => ({ ...t, createdAt: now, updatedAt: now }));
  await db.collection("treks").insertMany(treks);

  // ---------------------------------------------------------- experiences --
  await db.collection("experiences").insertMany([
    {
      slug: "bandipur-heritage-night", name: "Bandipur heritage night", location: "Bandipur, Tanahun", status: "published", sample: false,
      summary: "A night in Bandipur, the preserved Newari hill town between Kathmandu and Pokhara - traffic-free main street, traditional architecture, and Himalayan views from the ridge. An easy, cultural pause before or after your trek.",
      description: "A night in Bandipur, the preserved Newari hill town between Kathmandu and Pokhara - traffic-free main street, traditional architecture, and Himalayan views from the ridge. An easy, cultural pause before or after your trek.\n\nThe experience adds one night in a Bandipur guesthouse and routes your road transfer via Bandipur.",
      image: photo("bandipur", "Bandipur's hillside houses below a green ridge", "Bandipur"), gallery: [],
      durationNights: 1, inclusions: ["One night in a guesthouse in Bandipur", "Dinner and breakfast", "Road transfer routed via Bandipur"],
      price: 85, eligibleTrekIds: [T.abc, T.poon, T.langtang].map(String),
      availableFrom: null, availableTo: null, capacityNote: "Subject to guesthouse availability.",
    },
    {
      slug: "chitwan-wildlife-stay", name: "Chitwan wildlife stay", location: "Sauraha, Chitwan", status: "published", sample: false,
      summary: "Two nights in Sauraha, gateway to Chitwan National Park - Nepal's lowland jungle, home to one-horned rhino, gharial and, with luck, Bengal tiger. The complete contrast to the mountains: warm, green and slow.",
      description: "Two nights in Sauraha, gateway to Chitwan National Park - Nepal's lowland jungle, home to one-horned rhino, gharial and, with luck, Bengal tiger. The complete contrast to the mountains: warm, green and slow.\n\nIncludes guided park activities and road transfers back to Kathmandu or Pokhara.",
      image: photo("chitwan", "A young greater one-horned rhinoceros lying on a forest track in Chitwan", "Chitwan National Park"), gallery: [],
      durationNights: 2, inclusions: ["Two nights in a lodge in Sauraha", "All meals", "Guided park activities and park entry", "Road transfers"],
      price: 240, eligibleTrekIds: [T.ebc, T.abc, T.poon, T.langtang].map(String),
      availableFrom: null, availableTo: null, capacityNote: "Park activities depend on season and park rules.",
    },
  ].map((e) => ({ ...e, createdAt: now, updatedAt: now })));

  // ----------------------------------------------------------- departures --
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const off = (n) => { const d = new Date(today); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dep = (trek, startDate, capacity, offlineBooked, minGroup = 2) => ({
    trekId: trek.toHexString(), startDate, capacity, minGroup, offlineBooked, statusOverride: "", isPublic: true, notes: "Sample departure", sample: true, createdAt: now, updatedAt: now,
  });
  await db.collection("departures").insertMany([
    dep(T.abc, off(5), 12, 7),
    dep(T.ebc, off(9), 12, 10),
    dep(T.poon, off(12), 10, 1),
    dep(T.langtang, off(26), 10, 0),
    dep(T.ebc, "2027-03-20", 12, 3),
    dep(T.abc, "2027-03-27", 12, 0),
    dep(T.poon, "2027-04-03", 10, 4),
    dep(T.langtang, "2027-04-10", 10, 2),
    dep(T.ebc, "2027-04-17", 12, 12),
    dep(T.abc, "2027-10-09", 12, 0),
  ]);

  // ------------------------------------------------------------ advisory --
  await db.collection("advisories").insertOne({
    title: "Sample advisory: Lukla flight schedules", severity: "info", active: true, sample: true,
    body: "This is a sample route advisory showing how notices appear. In peak seasons Lukla flights may depart from Ramechhap (Manthali), a road transfer of several hours from Kathmandu. Your departure briefing will confirm the airport.",
    trekIds: [T.ebc.toHexString()], stayPointIds: [], disableWeather: false, suspendBooking: false, updatedAt: now,
  });
  console.log("catalogue seeded");
}

if (await empty("settings")) {
  await db.collection("settings").insertOne({
    _id: "site",
    currency: { base: "USD", enabled: ["USD", "EUR", "GBP", "NPR"], rates: { EUR: 0.92, GBP: 0.79, NPR: 134 }, ratesUpdatedAt: now, mode: "manual", sample: true },
    previewNotice: false,
  });
}

if (await empty("pages")) {
  const draft = (who) => `## Draft\n\nThis page is a draft placeholder. ${who}`;
  await db.collection("pages").insertMany([
    { slug: "about", title: "About Pala Trekking", draft: true, seoDescription: "Pala Trekking is a small trekking company based in Nepal running four treks from Kathmandu and Pokhara.",
      body: "Pala Trekking is a small trekking company based in Nepal. We run four treks - Everest Base Camp, Langtang Valley, Annapurna Base Camp and Ghorepani Poon Hill - from Kathmandu and Pokhara, and we built this website on one principle: show everything before you book.\n\nFull prices, full itineraries, altitude profiles, live departure numbers, and the cancellation policy in plain language. We are connected with Himalayan Yogini, and we bring the same approach - small groups, honest planning, and care for the mountains and the people who live in them.\n\n## Company details pending\n\nFounding story, owner/director details, team, company registration and tourism licence numbers will be published here once confirmed." },
    { slug: "terms", title: "Terms of Booking", draft: true, seoDescription: "Terms that apply to booking requests made through Pala Trekking.",
      body: `${draft("Final terms require review by Himalayan Yogini and their legal adviser.")}\n\n## Booking requests\n\nSubmitting the booking form sends a booking request. It is not a confirmed booking or a payment. We review availability and contact you to confirm the booking and arrange payment.\n\n## Prices\n\nPrices are set in the base currency shown on each page. Amounts shown in other currencies are estimates for guidance only.` },
    { slug: "privacy", title: "Privacy Notice", draft: true, seoDescription: "How Pala Trekking collects and uses personal information.",
      body: `${draft("Final wording requires review.")}\n\n## What we collect\n\nWhen you send a booking request or enquiry we collect your name, email address, phone number, country, the number of travellers and any message you write. We use this only to respond to you and to arrange your trek.\n\n## Departure board\n\nThe public departure board shows only the number of travellers on a departure. It never shows names, contact details, photographs or nationality.\n\n## Your choices\n\nYou can ask us to correct or delete your information by contacting us.` },
    { slug: "cancellation-policy", title: "Cancellation Policy", draft: true, seoDescription: "Cancellation conditions for Pala Trekking bookings.",
      body: `${draft("Cancellation periods, fees and refund terms must be confirmed by Himalayan Yogini and are not stated here.")}\n\n## Weather and safety\n\nWeather information on this site is guidance. It does not guarantee conditions and does not determine whether a route is safe or open. Your guide may change the itinerary for safety.` },
  ].map((p) => ({ ...p, updatedAt: now })));
}

if (await empty("faqs")) {
  await db.collection("faqs").insertMany([
    { category: "Booking", order: 1, published: true, question: "Is a booking request a confirmed booking?", answer: "No. Sending a request reserves nothing and takes no payment. We check the departure and confirm with you directly; only then is your place booked." },
    { category: "Booking", order: 2, published: true, question: "When and how do I pay?", answer: "No payment is taken online when you send a booking request. Once we confirm availability for your departure, we will send payment terms and instructions directly by email." },
    { category: "Booking", order: 3, published: true, question: "How big are the groups?", answer: "The departure board shows booked and remaining places for every date, so you can see the group size before you request." },
    { category: "Departures", order: 1, published: true, question: "What does \"confirmed\" and \"forming\" mean?", answer: "Confirmed means the departure will run. Forming means it runs once minimum numbers are reached; we will tell you before you commit if a forming date does not reach its minimum." },
    { category: "Prices", order: 1, published: true, question: "Is the price I see the full price?", answer: "The price beside each trek is the trek price in its base currency. Each trek page lists exactly what is included and not included. Other currencies shown are estimates." },
    { category: "Prices", order: 2, published: true, question: "What is not included?", answer: "International flights, Nepal visa, travel insurance, personal expenses and items listed under \"Not included\" on your trek page." },
    { category: "Weather & safety", order: 1, published: true, question: "What happens if weather delays the trek?", answer: "Mountain weather, especially flights to Lukla, can delay an itinerary. We build in flexibility where we can; see the Cancellation Policy for how weather changes are handled." },
    { category: "Weather & safety", order: 2, published: true, question: "Do I need travel insurance?", answer: "Yes - insurance covering high-altitude trekking and helicopter evacuation is essential for our treks, and mandatory for Everest Base Camp." },
    { category: "Preparation", order: 1, published: true, question: "How fit do I need to be?", answer: "Each trek page states difficulty and daily walking hours honestly. Poon Hill is moderate; Everest Base Camp is strenuous and needs prior multi-day walking fitness." },
    { category: "Preparation", order: 2, published: true, question: "What permits are included?", answer: "National park and local permits required for your route are arranged by us where listed under \"Included\" on your trek page." },
  ]);
}

if (await empty("users")) {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@palatrek.test").toLowerCase();
  const pw = process.env.SEED_ADMIN_PASSWORD;
  if (!pw) throw new Error("Set SEED_ADMIN_PASSWORD in .env.local");
  await db.collection("users").insertOne({ email, name: "Administrator", role: "admin", passwordHash: hashPassword(pw), mustChangePassword: true, active: true, createdAt: now });
  console.log("admin user created:", email);
}

await client.close();
console.log("done");
