const fs = require("fs");
const mongoose = require("mongoose");
const Project = require("./src/models/Project");

const file = "C:/LabSphere/dataset/data/life-sciences-practicals.json";
const rows = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const norm = v => String(v || "").trim().toLowerCase();
const arr = v => Array.isArray(v) ? v : [];

async function main() {
  await mongoose.connect("mongodb://127.0.0.1:27017/labsphere");

  const existing = await Project.find({}, "title datasetId slug").lean();
  const titles = new Set(existing.map(x => norm(x.title)));
  const ids = new Set(existing.map(x => norm(x.datasetId)));
  const slugs = new Set(existing.map(x => norm(x.slug)).filter(Boolean));

  let checked = 0;
  let valid = 0;
  let invalid = 0;
  let slugConflicts = 0;
  let idConflicts = 0;

  console.log("\n========== PRACTICAL FAILURE DIAGNOSTIC ==========");

  for (const item of rows) {
    const datasetId = item.datasetId || item.datasetKey;

    if (titles.has(norm(item.title)) || (datasetId && ids.has(norm(datasetId)))) {
      continue;
    }

    checked++;

    const doc = new Project({
      datasetId,
      title: item.title,
      slug: item.slug || undefined,
      description: item.description || "",
      aim: item.aim || "",
      principle: item.principle || "",
      methodology: arr(item.methodology),
      procedureSteps: arr(item.procedureSteps),
      materials: arr(item.materials),
      reagentDetails: arr(item.reagentDetails),
      formulas: arr(item.formulas),
      instruments: arr(item.instruments),
      instrumentGuides: arr(item.instrumentGuides),
      advantages: arr(item.advantages),
      limitations: arr(item.limitations),
      results: item.results || "",
      observations: arr(item.observations).map(o =>
        typeof o === "string"
          ? { title: o, description: "", interpretation: "", images: [] }
          : {
              title: o.title || "",
              description: o.description || "",
              interpretation: o.interpretation || "",
              images: arr(o.images)
            }
      ),
      safetyPrecautions: arr(item.safetyPrecautions),
      category: item.category || "Practical",
      difficulty: norm(item.difficulty),
      tags: arr(item.tags),
      isPublished: false
    });

    const error = await doc.validate().then(() => null).catch(e => e);

    if (error) {
      invalid++;
      console.log("\nVALIDATION ERROR:", item.title);
      console.log(error.message);
    } else {
      valid++;
    }

    if (item.slug && slugs.has(norm(item.slug))) {
      slugConflicts++;
      console.log("\nSLUG CONFLICT:", item.title, "=>", item.slug);
    }

    if (datasetId && ids.has(norm(datasetId))) {
      idConflicts++;
      console.log("\nDATASET ID CONFLICT:", item.title, "=>", datasetId);
    }

    if (checked <= 3) {
      console.log("\nCHECKED:", item.title, "| difficulty:", item.difficulty);
    }
  }

  console.log("\n========== DIAGNOSTIC SUMMARY ==========");
  console.log("Remaining practicals checked:", checked);
  console.log("Schema valid:", valid);
  console.log("Schema invalid:", invalid);
  console.log("Slug conflicts:", slugConflicts);
  console.log("Dataset ID conflicts:", idConflicts);

  await mongoose.disconnect();
}

main().catch(async e => {
  console.error(e);
  await mongoose.disconnect();
  process.exitCode = 1;
});

