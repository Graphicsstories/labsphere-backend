const mongoose = require("mongoose");

const Project = require("./src/models/Project");
const Instrument = require("./src/models/Instrument");
const Article = require("./src/models/Article");

async function main() {
  await mongoose.connect("mongodb://127.0.0.1:27017/labsphere");

  const models = [
    ["Projects & Practicals", Project],
    ["Instruments", Instrument],
    ["Research Articles", Article]
  ];

  console.log("\n========== BEFORE PUBLISHING ==========");

  for (const [name, Model] of models) {
    const total = await Model.countDocuments({});
    const drafts = await Model.countDocuments({ isPublished: { $ne: true } });
    console.log(`${name}: ${total} total, ${drafts} unpublished`);
  }

  console.log("\nPublishing all records...");

  for (const [name, Model] of models) {
    const result = await Model.updateMany(
      { isPublished: { $ne: true } },
      { $set: { isPublished: true } }
    );

    console.log(`${name}: ${result.modifiedCount} published`);
  }

  console.log("\n========== FINAL PUBLISH STATUS ==========");

  for (const [name, Model] of models) {
    const total = await Model.countDocuments({});
    const published = await Model.countDocuments({ isPublished: true });
    const drafts = await Model.countDocuments({ isPublished: { $ne: true } });

    console.log(`${name}: ${published}/${total} published; ${drafts} remaining drafts`);
  }

  await mongoose.disconnect();
}

main().catch(async error => {
  console.error("Publishing failed:", error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
