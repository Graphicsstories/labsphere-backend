const Project = require("./src/models/Project");

const path = Project.schema.path("observations");

console.log("\n========== OBSERVATION SCHEMA ==========");
console.log("Type:", path.instance);

if (path.schema) {
  for (const [field, config] of Object.entries(path.schema.paths)) {
    if (field !== "__v") {
      console.log(`${field}: ${config.instance}${config.isRequired ? " (required)" : ""}`);
    }
  }
} else {
  console.log("No embedded schema found.");
}

console.log("\n========== PRACTICAL OBSERVATION SAMPLE ==========");
const fs = require("fs");
const data = JSON.parse(
  fs.readFileSync("C:/LabSphere/dataset/data/life-sciences-practicals.json", "utf8").replace(/^\uFEFF/, "")
);

console.log(JSON.stringify(data[0].observations, null, 2));
