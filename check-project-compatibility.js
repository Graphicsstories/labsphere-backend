const fs = require("fs");
const Project = require("./src/models/Project");

const file = "C:\\LabSphere\\dataset\\data\\life-sciences-projects.json";
const data = JSON.parse(
    fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")
);

const schemaPaths = Object.keys(Project.schema.paths);
const datasetFields = [...new Set(data.flatMap(p => Object.keys(p)))];

console.log("\nMODEL COMPATIBILITY CHECK");
console.log("Dataset records:", data.length);
console.log("Model strict mode:", Project.schema.options.strict);

console.log("\nSUPPORTED DATASET FIELDS:");
console.log(datasetFields.filter(f => schemaPaths.includes(f)));

console.log("\nUNSUPPORTED DATASET FIELDS:");
console.log(datasetFields.filter(f =>
    !schemaPaths.includes(f) && !["_id", "__v"].includes(f)
));

console.log("\nMODEL SCHEMA PATHS:");
console.log(schemaPaths);

console.log("\nMONGOOSE VALIDATION:");
let failures = 0;

for (const record of data) {
    const doc = new Project(record);
    const error = doc.validateSync();

    if (error) {
        failures++;
        console.log(
            record.datasetId,
            Object.values(error.errors).map(e => ({
                field: e.path,
                message: e.message
            }))
        );
    }
}

console.log("Records with validation errors:", failures);
console.log("Read-only check. Nothing saved to MongoDB.");
