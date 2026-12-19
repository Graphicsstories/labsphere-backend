require("dotenv").config();

const fs = require("fs");
const mongoose = require("mongoose");
const Project = require("./src/models/Project");

const file = "C:\\LabSphere\\dataset\\data\\life-sciences-projects.json";

async function importProjects() {
  try {
    const raw = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
    const data = JSON.parse(raw);

    if (!Array.isArray(data) || data.length !== 30) {
      throw new Error("Dataset must contain exactly 30 projects.");
    }

    const ids = data.map(p => p.datasetId);

    if (ids.some(id => !id) || new Set(ids).size !== 30) {
      throw new Error("Dataset IDs are missing or duplicated.");
    }

    const records = data.map(record => ({
      ...record,
      observations: record.observations.map((item, index) =>
        typeof item === "string"
          ? {
              title: `Observation ${index + 1}`,
              description: item,
              interpretation: "",
              images: []
            }
          : item
      ),
      isPublished: false
    }));

    const docs = records.map(record => new Project(record));

    for (let i = 0; i < docs.length; i++) {
      await docs[i].validate();
    }

    await mongoose.connect(
      process.env.MONGODB_URI ||
      process.env.MONGO_URI ||
      process.env.DATABASE_URL
    );

    const existing = await Project.countDocuments();

    if (existing !== 0) {
      throw new Error(
        `Import cancelled: projects collection contains ${existing} records.`
      );
    }

    console.log("Preflight passed. Importing 30 draft projects...");

    const inserted = await Project.insertMany(records, {
      ordered: true
    });

    console.log("\nIMPORT RESULT");
    console.log("Inserted:", inserted.length);
    console.log("Database:", mongoose.connection.name);

    const count = await Project.countDocuments();
    const drafts = await Project.countDocuments({ isPublished: false });
    const published = await Project.countDocuments({ isPublished: true });

    console.log("Total projects:", count);
    console.log("Drafts:", drafts);
    console.log("Published:", published);

    for (const id of ["LS-PROJ-006", "LS-PROJ-025"]) {
      const p = await Project.findOne({ datasetId: id }).lean();

      console.log(id, {
        found: !!p,
        images: p?.images?.length ?? 0,
        verifiedValues: [...new Set((p?.images || []).map(i => i.verified))]
      });
    }

    if (count !== 30 || drafts !== 30 || published !== 0) {
      console.error("WARNING: Post-import totals do not match expectations.");
    } else {
      console.log("\nSUCCESS: All 30 projects imported as drafts.");
    }
  } catch (err) {
    console.error("\nIMPORT STOPPED:", err.message);
  } finally {
    if (mongoose.connection.readyState) {
      await mongoose.disconnect();
    }
  }
}

importProjects();
