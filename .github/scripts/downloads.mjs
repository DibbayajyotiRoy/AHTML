// Prints a shields endpoint JSON with all-time npm downloads summed over public packages/*.
import { readdirSync, readFileSync } from "node:fs";

const day = 864e5, iso = (d) => new Date(d).toISOString().slice(0, 10);
const get = async (u) => {
  const r = await fetch(u);
  if (!r.ok) throw new Error(`${r.status} ${u}`);
  return r.json();
};

const names = readdirSync("packages")
  .map((d) => JSON.parse(readFileSync(`packages/${d}/package.json`, "utf8")))
  .filter((p) => !p.private && p.name)
  .map((p) => p.name);

let total = 0;
for (const name of names) {
  const { time } = await get(`https://registry.npmjs.org/${name.replace("/", "%2F")}`);
  const end = Date.now();
  for (let s = Date.parse(time.created); s <= end; s += 500 * day) { // 500d < 18mo cap
    const e = Math.min(s + 499 * day, end);
    total += (await get(`https://api.npmjs.org/downloads/point/${iso(s)}:${iso(e)}/${name}`)).downloads;
  }
}

console.error(`${names.length} packages, ${total} downloads`);
console.log(JSON.stringify({
  schemaVersion: 1,
  label: "npm downloads",
  message: new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(total).toLowerCase(),
  color: "blue",
}));
