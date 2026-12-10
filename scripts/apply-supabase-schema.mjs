#!/usr/bin/env node
/**
 * Applies supabase/schema.sql through the Supabase Management API.
 *
 * Required environment:
 *   SUPABASE_ACCESS_TOKEN  Management API token (server-side only)
 *   SUPABASE_PROJECT_REF   Project reference from the Supabase dashboard
 *
 * Example:
 *   SUPABASE_ACCESS_TOKEN=... SUPABASE_PROJECT_REF=abc123 npm run db:apply
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const token = process.env.SUPABASE_ACCESS_TOKEN;
const projectRef = process.env.SUPABASE_PROJECT_REF;

if (!token || !projectRef) {
  console.error("Set SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF before applying the schema.");
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const schemaPath = path.join(root, "supabase", "schema.sql");
const query = await readFile(schemaPath, "utf8");

if (!query.trim()) {
  console.error("supabase/schema.sql is empty.");
  process.exit(1);
}

const response = await fetch(
  `https://api.supabase.com/v1/projects/${encodeURIComponent(projectRef)}/database/query`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  },
);

if (!response.ok) {
  const detail = await response.text();
  console.error(`Supabase schema update failed (${response.status}).`);
  console.error(detail);
  process.exit(1);
}

const result = await response.json();
console.log("Supabase schema applied successfully.");
console.log(JSON.stringify(result, null, 2));
