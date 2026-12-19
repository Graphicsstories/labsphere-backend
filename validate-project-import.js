require("dotenv").config();

const fs = require("fs");
const mongoose = require("mongoose");
const Project = require("./src/models/Project");

const file = "C:\\LabSphere\\dataset\\data\\life-sciences-projects.json";

async function inspect() {
    try {
        const raw = fs.readFileSync(file);
        const json = raw.toString("utf8").replace(/^\uFEFF/, "");
        const data = JSON.parse(json);

        console.log("\nDATASET VALIDATION");
        console.log("Root is array:", Array.isArray(data));
        console.log("Project count:", Array.isArray(data) ? data.length : 0);

        if (!Array.isArray(data)) {
            throw new Error("Dataset root is not an array.");
        }

        const ids = data.map(p => p.datasetId || p.id).filter(Boolean);
        const titles = data.map(p => p.title).filter(Boolean);

        console.log("Missing IDs:", data.filter(p => !(p.datasetId || p.id)).length);
        console.log("Missing titles:", data.filter(p => !p.title).length);
        console.log("Duplicate IDs:", [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]);
        console.log("Duplicate titles:", [...new Set(titles.filter((t, i) => titles.indexOf(t) !== i))]);

        console.log("\nDATASET FIELD NAMES:");
        console.log([...new Set(data.flatMap(p => Object.keys(p)))].sort());

        console.log("\nPROJECT MODEL REQUIRED FIELDS:");
        console.log(
            Object.entries(Project.schema.paths)
                .filter(([, path]) => path.isRequired)
                .map(([key]) => key)
        );

        console.log("\nAPPROVED IMAGE SUMMARY:");
        for (const p of data.filter(p =>
            ["LS-PROJ-006", "LS-PROJ-025"].includes(p.datasetId || p.id)
        )) {
            console.log({
                id: p.datasetId || p.id,
                title: p.title,
                imageCount: Array.isArray(p.images) ? p.images.length : "not an array",
                verifiedValues: Array.isArray(p.images)
                    ? [...new Set(p.images.map(i => i.verified))]
                    : []
            });
        }

        await mongoose.connect(
            process.env.MONGODB_URI ||
            process.env.MONGO_URI ||
            process.env.DATABASE_URL
        );

        console.log("\nMONGODB");
        console.log("Database:", mongoose.connection.name);
        console.log("Existing project count:", await Project.countDocuments());

        console.log("\nREAD-ONLY VALIDATION COMPLETE. No records modified.");
    } catch (error) {
        console.log("STOPPED:", error.message);
    } finally {
        if (mongoose.connection.readyState) {
            await mongoose.disconnect();
        }
    }
}

inspect();
