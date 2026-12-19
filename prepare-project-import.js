require("dotenv").config();

const fs = require("fs");
const mongoose = require("mongoose");
const Project = require("./src/models/Project");

const file = "C:\\LabSphere\\dataset\\data\\life-sciences-projects.json";

async function run() {
  try {
    const raw = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
    const data = JSON.parse(raw);

    if (!Array.isArray(data) || data.length !== 30) {
      throw new Error(`Expected 30 projects; found ${data.length}`);
    }

    const ids = data.map(p => p.datasetId);

    if (ids.some(id => !id) || new Set(ids).size !== 30) {
      throw new Error("Missing or duplicate dataset IDs.");
    }

    let mappedObservations = 0;
    const errors = [];

    for (const record of data) {
      if (!Array.isArray(record.observations)) {
        errors.push(`${record.datasetId}: observations is not an array`);
        continue;
      }

      record.observations = record.observations.map((item, index) => {
        if (typeof item === "string") {
          mappedObservations++;
          return {
            title: `Observation ${index + 1}`,
            description: item,
            interpretation: "",
            images: []
          };
        }
        return item;
      });

      record.isPublished = false;

      const doc = new Project(record);

      try {
        await doc.validate();
      } catch (err) {
        errors.push(`${record.datasetId}: ${err.message}`);
      }
    }

    console.log("\nDRY-RUN VALIDATION");
    console.log("Dataset projects:", data.length);
    console.log("Unique dataset IDs:", new Set(ids).size);
    console.log("Missing titles:", data.filter(p => !p.title).length);
    console.log("Mapped observation strings:", mappedObservations);
    console.log("Draft records:", data.filter(p => p.isPublished === false).length);
    console.log("Published records:", data.filter(p => p.isPublished === true).length);

    for (const id of ["LS-PROJ-006", "LS-PROJ-025"]) {
      const p = data.find(x => x.datasetId === id);
      console.log(`${id} images:`, p?.images?.length ?? "NOT FOUND");
      console.log(`${id} verified values:`,
        [...new Set((p?.images || []).map(i => i.verified))]);
    }

    console.log("\nVALIDATION ERRORS:", errors.length);
    errors.slice(0, 30).forEach(e => console.log(e));

    await mongoose.connect(
      process.env.MONGODB_URI ||
      process.env.MONGO_URI ||
      process.env.DATABASE_URL
    );

    const existing = await Project.countDocuments();

    console.log("\nDATABASE:", mongoose.connection.name);
    console.log("Existing project records:", existing);

    if (existing !== 0) {
      console.log("STOP: Database is not empty. No import performed.");
    } else if (errors.length === 0 && mappedObservations > 0) {
      console.log("\nSUCCESS: All 30 projects passed validation.");
      console.log("READY FOR IMPORT. No records were written.");
    } else {
      console.log("\nSTOP: Resolve validation errors before import.");
    }
  } catch (err) {
    console.error("DRY RUN STOPPED:", err.message);
  } finally {
    if (mongoose.connection.readyState) {
      await mongoose.disconnect();
    }
  }
}

run();
