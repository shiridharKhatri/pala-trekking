import "server-only";
import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017";
const dbName = process.env.MONGODB_DB ?? "palatrek";

declare global {
  var __palatrekClient: MongoClient | undefined;
}

function isTopologyClosed(c: MongoClient): boolean {
  const topo = (c as unknown as { topology?: { isDestroyed?: () => boolean; s?: { state?: string } } }).topology;
  if (!topo) return false;
  if (typeof topo.isDestroyed === "function" && topo.isDestroyed()) return true;
  if (topo.s?.state === "closed" || topo.s?.state === "closing") return true;
  return false;
}

function client(): MongoClient {
  const existing = globalThis.__palatrekClient;
  if (existing && !isTopologyClosed(existing)) {
    return existing;
  }

  const c = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
  });

  const reset = () => {
    if (globalThis.__palatrekClient === c) {
      globalThis.__palatrekClient = undefined;
    }
  };
  c.once("close", reset);
  c.once("topologyClosed", reset);

  globalThis.__palatrekClient = c;
  return c;
}

export async function db(): Promise<Db> {
  return client().db(dbName);
}

export const C = {
  gateways: "gateways",
  regions: "regions",
  treks: "treks",
  stayPoints: "stayPoints",
  experiences: "experiences",
  departures: "departures",
  bookings: "bookings",
  advisories: "advisories",
  settings: "settings",
  pages: "pages",
  faqs: "faqs",
  guides: "guides",
  posts: "posts",
  inquiries: "inquiries",
  users: "users",
  sessions: "sessions",
  audit: "audit",
} as const;
