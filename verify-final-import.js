const mongoose = require("mongoose");
const Project = require("./src/models/Project");
const Instrument = require("./src/models/Instrument");
const Article = require("./src/models/Article");

async function main() {
  await mongoose.connect("mongodb://127.0.0.1:27017/labsphere");

  const projects = await Project.find().lean();
  const instruments = await Instrument.find().lean();
  const articles = await Article.find().lean();

  console.log("\n========== LABSPHERE DATABASE TOTALS ==========");
  console.log("Projects + Practicals:", projects.length);
  console.log("Instruments:", instruments.length);
  console.log("Research Articles:", articles.length);

  console.log("\n========== PUBLICATION STATUS ==========");
  console.log("Unpublished projects:", projects.filter(x => !x.isPublished).length);
  console.log("Published projects:", projects.filter(x => x.isPublished).length);
  console.log("Unpublished instruments:", instruments.filter(x => !x.isPublished).length);
  console.log("Unpublished articles:", articles.filter(x => !x.isPublished).length);

  console.log("\n========== PRACTICAL DATASET CHECK ==========");
  const fs = require("fs");
  const practicals = JSON.parse(
    fs.readFileSync("C:/LabSphere/dataset/data/life-sciences-practicals.json", "utf8").replace(/^\uFEFF/, "")
  );

  const existingIds = new Set(projects.map(x => String(x.datasetId || "").toLowerCase()));
  const missing = practicals.filter(x =>
    !existingIds.has(String(x.datasetId || x.datasetKey || "").toLowerCase())
  );

  console.log("Dataset practicals:", practicals.length);
  console.log("Missing dataset IDs:", missing.length);
  missing.forEach(x => console.log("MISSING:", x.datasetId || x.datasetKey, x.title));

  await mongoose.disconnect();
}

main().catch(async e => {
  console.error(e);
  await mongoose.disconnect();
  process.exitCode = 1;
});
