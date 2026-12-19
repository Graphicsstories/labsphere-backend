const mongoose = require("mongoose");

const models = {
  Project: require("./src/models/Project"),
  Instrument: require("./src/models/Instrument"),
  Article: require("./src/models/Article"),
  Course: require("./src/models/Course")
};

for (const [name, Model] of Object.entries(models)) {
  console.log(`\n========== ${name} SCHEMA ==========`);
  for (const [field, config] of Object.entries(Model.schema.paths)) {
    if (field === "__v") continue;
    console.log(`${field}: ${config.instance}${config.isRequired ? " (required)" : ""}`);
  }
  console.log("Indexes:", JSON.stringify(Model.schema.indexes()));
}

async function main() {
  await mongoose.connect("mongodb://127.0.0.1:27017/labsphere");

  const dataset = require("C:/LabSphere/dataset/data/life-sciences-projects.json");
  const existing = await models.Project.find({}, "title slug datasetId").lean();

  const normalize = s => String(s || "").trim().toLowerCase();
  const existingTitles = new Set(existing.map(x => normalize(x.title)));

  console.log("\n========== PROJECT DUPLICATE CHECK ==========");
  console.log("Existing database projects:", existing.length);
  console.log("Dataset projects:", dataset.length);
  console.log("Matching titles:", dataset.filter(x => existingTitles.has(normalize(x.title))).length);
  console.log("Dataset titles not currently in database:");
  for (const item of dataset) {
    if (!existingTitles.has(normalize(item.title))) console.log("-", item.title);
  }

  await mongoose.disconnect();
}

main().catch(async error => {
  console.error(error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
