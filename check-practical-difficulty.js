const fs = require("fs");
const Project = require("./src/models/Project");

const data = JSON.parse(
  fs.readFileSync("C:/LabSphere/dataset/data/life-sciences-practicals.json", "utf8").replace(/^\uFEFF/, "")
);

const path = Project.schema.path("difficulty");

console.log("\n========== PROJECT DIFFICULTY ENUM ==========");
console.log("Accepted values:", path.enumValues);

console.log("\n========== PRACTICAL DATASET VALUES ==========");
console.log([...new Set(data.map(x => x.difficulty).filter(Boolean))]);

console.log("\n========== PRACTICAL COUNTS ==========");
console.log("Total practicals:", data.length);
console.log("Missing difficulty:", data.filter(x => !x.difficulty).length);
console.log("Missing title:", data.filter(x => !x.title).length);
console.log("Missing dataset ID:", data.filter(x => !(x.datasetId || x.datasetKey)).length);
