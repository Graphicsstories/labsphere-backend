const mongoose = require("mongoose");
const Project = require("./src/models/Project");

async function main() {
  await mongoose.connect("mongodb://127.0.0.1:27017/labsphere");

  const item = await Project.findOne({
    title: "Demonstration of Diffusion Through a Selectively Permeable Membrane Model"
  }).lean();

  console.log("\n========== EXISTING PRACTICAL ==========");
  if (!item) {
    console.log("No matching title found.");
  } else {
    console.log(JSON.stringify({
      id: item._id,
      title: item.title,
      datasetId: item.datasetId,
      description: item.description,
      aim: item.aim,
      principle: item.principle,
      isPublished: item.isPublished
    }, null, 2));
  }

  await mongoose.disconnect();
}

main().catch(async e => {
  console.error(e);
  await mongoose.disconnect();
  process.exitCode = 1;
});
