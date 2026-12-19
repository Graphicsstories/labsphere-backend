const fs = require("fs");
const path = "C:/LabSphere/dataset/data";

const files = [
  "life-sciences-projects.json",
  "life-sciences-practicals.json",
  "life-sciences-instruments.json",
  "life-sciences-articles.json",
  "life-sciences-articles-verified.json"
];

for (const file of files) {
  const full = `${path}/${file}`;
  try {
    const raw = fs.readFileSync(full, "utf8").replace(/^\uFEFF/, "");
    const data = JSON.parse(raw);
    const rows = Array.isArray(data) ? data :
      Array.isArray(data.items) ? data.items :
      Array.isArray(data.records) ? data.records : [];

    console.log(`\n--- ${file} ---`);
    console.log("Top-level type:", Array.isArray(data) ? "array" : typeof data);
    console.log("Record count:", rows.length);
    if (!Array.isArray(data)) console.log("Top-level keys:", Object.keys(data));
    if (rows.length) {
      console.log("First record fields:", Object.keys(rows[0]));
      const sample = {};
      for (const [key, value] of Object.entries(rows[0])) {
        sample[key] = Array.isArray(value)
          ? `[array: ${value.length}]`
          : typeof value === "string" && value.length > 180
            ? value.slice(0, 180) + "..."
            : value;
      }
      console.log("First record preview:", JSON.stringify(sample, null, 2));
    }
  } catch (e) {
    console.log(`\n--- ${file} ---`);
    console.log("READ ERROR:", e.message);
  }
}
