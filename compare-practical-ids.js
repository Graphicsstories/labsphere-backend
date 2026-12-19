const fs = require("fs");

const data = JSON.parse(
  fs.readFileSync("C:/LabSphere/dataset/data/life-sciences-practicals.json", "utf8").replace(/^\uFEFF/, "")
);

for (const id of ["LS-PRAC-017", "LS-PRAC-049"]) {
  const item = data.find(x => (x.datasetId || x.datasetKey) === id);
  console.log("\n========== " + id + " ==========");
  console.log(item ? JSON.stringify({
    datasetId: item.datasetId || item.datasetKey,
    title: item.title,
    aim: item.aim,
    principle: item.principle
  }, null, 2) : "Not found");
}
