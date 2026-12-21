import { existsSync } from "node:fs";
import { closeDb } from "../src/db/client";
import { ensureSamples, samplePairingPath } from "../src/modules/tenants/samples";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.APP_URL ?? "http://localhost:3000";
for (const s of await ensureSamples()) console.log(`\n${s.name}\n  Customer: ${url}/s/${s.slug}\n  Staff:    ${url}${await samplePairingPath(s.slug)}`);
console.log(`\nOr run "pnpm dev" and open ${url}/demo. Staff PIN 1111, manager PIN 2222.`);
await closeDb();
