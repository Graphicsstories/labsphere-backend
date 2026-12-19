const fs = require("fs");
const mongoose = require("mongoose");

const BASE = "C:/LabSphere/dataset/data";
const DB = "mongodb://127.0.0.1:27017/labsphere";

const Project = require("./src/models/Project");
const Instrument = require("./src/models/Instrument");
const Article = require("./src/models/Article");

function readDataset(filename) {
  return JSON.parse(
    fs.readFileSync(`${BASE}/${filename}`, "utf8").replace(/^\uFEFF/, "")
  );
}

function norm(value) {
  return String(value || "").trim().toLowerCase();
}

function safeArray(value) {
  return Array.isArray(value) ? value : [];
}

function difficulty(value) {
  const normalized = norm(value);
  return ["beginner", "intermediate", "advanced"].includes(normalized)
    ? normalized
    : "beginner";
}

async function importPracticals() {
  const rows = readDataset("life-sciences-practicals.json");
  const existing = await Project.find({}, "title datasetId").lean();

  const titles = new Set(existing.map(x => norm(x.title)));
  const ids = new Set(existing.map(x => norm(x.datasetId)));

  let imported = 0, skipped = 0, failed = 0;

  for (const item of rows) {
    const datasetId = item.datasetId || item.datasetKey;
    if (!item.title || titles.has(norm(item.title)) || (datasetId && ids.has(norm(datasetId)))) {
      skipped++;
      continue;
    }

    try {
      const doc = new Project({
        datasetId,
        title: item.title,
        slug: item.slug || undefined,
        description: item.description || "",
        aim: item.aim || "",
        principle: item.principle || "",
        methodology: safeArray(item.methodology),
        procedureSteps: safeArray(item.procedureSteps),
        materials: safeArray(item.materials),
        reagentDetails: safeArray(item.reagentDetails),
        formulas: safeArray(item.formulas),
        instruments: safeArray(item.instruments),
        instrumentGuides: safeArray(item.instrumentGuides),
        advantages: safeArray(item.advantages),
        limitations: safeArray(item.limitations),
        results: item.results || "",
        observations: safeArray(item.observations).map(o =>
          typeof o === "string"
            ? { title: o, description: "", interpretation: "", images: [] }
            : {
                title: o.title || "",
                description: o.description || "",
                interpretation: o.interpretation || "",
                images: safeArray(o.images)
              }
        ),
        safetyPrecautions: safeArray(item.safetyPrecautions),
        category: item.category || "Practical",
        difficulty: difficulty(item.difficulty),
        tags: safeArray(item.tags),
        isPublished: false
      });

      await doc.save();
      imported++;
      titles.add(norm(item.title));
      if (datasetId) ids.add(norm(datasetId));
    } catch (error) {
      failed++;
      console.error("Practical failed:", item.title, "-", error.message);
    }
  }

  return { imported, skipped, failed };
}

async function importInstruments() {
  const rows = readDataset("life-sciences-instruments.json");
  const existing = await Instrument.find({}, "name").lean();
  const names = new Set(existing.map(x => norm(x.name)));

  let imported = 0, skipped = 0, failed = 0;

  for (const item of rows) {
    if (!item.name || names.has(norm(item.name))) {
      skipped++;
      continue;
    }

    try {
      const doc = new Instrument({
        name: item.name,
        description: item.description || "",
        principle: item.principle || "",
        workingMechanism: item.workingMechanism || "",
        applications: safeArray(item.applications),
        components: safeArray(item.components),
        operatingProcedure: safeArray(item.operatingProcedure),
        safetyPrecautions: safeArray(item.safetyPrecautions),
        maintenance: safeArray(item.maintenance),
        category: item.category || "",
        imageUrl: item.imageUrl || "",
        videoUrl: item.videoUrl || "",
        images: safeArray(item.images),
        videos: safeArray(item.videos),
        tags: safeArray(item.tags),
        isPublished: false
      });

      await doc.save();
      imported++;
      names.add(norm(item.name));
    } catch (error) {
      failed++;
      console.error("Instrument failed:", item.name, "-", error.message);
    }
  }

  return { imported, skipped, failed };
}

async function importArticles() {
  const rows = readDataset("life-sciences-articles.json");
  const existing = await Article.find({}, "title doi url").lean();

  const dois = new Set(existing.map(x => norm(x.doi)).filter(Boolean));
  const urls = new Set(existing.map(x => norm(x.url)).filter(Boolean));
  const titles = new Set(existing.map(x => norm(x.title)));

  let imported = 0, skipped = 0, failed = 0;

  for (const item of rows) {
    const doi = norm(item.doi);
    const url = norm(item.url);
    const title = norm(item.title);

    if (!item.title || !/^https?:\/\//i.test(item.url || "") ||
        (doi && dois.has(doi)) || urls.has(url) || titles.has(title)) {
      skipped++;
      continue;
    }

    try {
      const doc = new Article({
        title: item.title,
        abstract: item.abstract || "",
        authors: safeArray(item.authors),
        journal: item.journal || "",
        publicationDate: item.publicationDate || undefined,
        doi: item.doi || "",
        url: item.url,
        source: item.source || "Europe PMC",
        category: item.category || "",
        keywords: safeArray(item.keywords),
        isPublished: false
      });

      await doc.save();
      imported++;
      if (doi) dois.add(doi);
      urls.add(url);
      titles.add(title);
    } catch (error) {
      failed++;
      console.error("Article failed:", item.title, "-", error.message);
    }
  }

  return { imported, skipped, failed };
}

async function main() {
  await mongoose.connect(DB);
  console.log("Connected to LabSphere database.");
  console.log("Existing projects will be preserved.");
  console.log("All imported records will remain unpublished.\n");

  const results = {
    practicals: await importPracticals(),
    instruments: await importInstruments(),
    articles: await importArticles()
  };

  console.log("\n========== IMPORT SUMMARY ==========");
  for (const [name, result] of Object.entries(results)) {
    console.log(`${name}:`, result);
  }

  console.log(
    "Total imported:",
    Object.values(results).reduce((sum, x) => sum + x.imported, 0)
  );

  console.log("\nNo existing records were intentionally modified or deleted.");
  await mongoose.disconnect();
}

main().catch(async error => {
  console.error("IMPORT STOPPED:", error);
  await mongoose.disconnect();
  process.exitCode = 1;
});

