// Create (or reset) an admin account with a one-time TEMPORARY password.
//
//   npm run admin:create -- --email you@example.com [--name "Your Name"] [--role admin|content]
//   npm run admin:create -- --email you@example.com --reset   (existing user: new temp password, unlock)
//
// A random temporary password is generated and printed ONCE. It is never read
// from or written to any env file. The account is flagged mustChangePassword,
// so the first sign-in forces a new password. Run this on the server, then
// sign in at /admin and change it immediately.

import { MongoClient } from "mongodb";
import { readFileSync, existsSync } from "node:fs";
import { scryptSync, randomBytes } from "node:crypto";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

const email = arg("email")?.trim().toLowerCase();
const name = arg("name")?.trim() || "Administrator";
const role = arg("role") ?? "admin";
const RESET = process.argv.includes("--reset");

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:create -- --email you@example.com [--name "Name"] [--role admin|content] [--reset]');
  process.exit(1);
}
if (!["admin", "content"].includes(role)) {
  console.error("--role must be admin or content");
  process.exit(1);
}

function hashPassword(pw) {
  const salt = randomBytes(16);
  const hash = scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString("base64")}$${hash.toString("base64")}`;
}

// 18 random bytes -> 24 url-safe chars (well above the 12-char minimum)
const temp = randomBytes(18).toString("base64url");

const client = await new MongoClient(process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017").connect();
try {
  const db = client.db(process.env.MONGODB_DB ?? "palatrek");
  const users = db.collection("users");
  const now = new Date();
  const existing = await users.findOne({ email });

  if (existing && !RESET) {
    console.error(`User ${email} already exists. Re-run with --reset to issue a new temporary password.`);
    process.exitCode = 1;
  } else if (existing) {
    await users.updateOne(
      { _id: existing._id },
      { $set: { passwordHash: hashPassword(temp), mustChangePassword: true, active: true, updatedAt: now } },
    );
    // Sign out any existing sessions for this user
    await db.collection("sessions").deleteMany({ userId: existing._id.toHexString() });
    console.log(`Password reset for ${email}`);
  } else {
    await users.insertOne({ email, name, role, passwordHash: hashPassword(temp), mustChangePassword: true, active: true, createdAt: now });
    console.log(`Created ${role} user ${email}`);
  }

  if (!process.exitCode) {
    console.log("\n  Temporary password (shown once):\n");
    console.log(`    ${temp}\n`);
    console.log("  Sign in at /admin - you will be asked to set a new password.\n");
  }
} finally {
  await client.close();
}
