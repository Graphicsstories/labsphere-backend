const { MongoClient } = require("mongodb");
const { EJSON } = require("bson");
const fs = require("fs");
const path = require("path");

(async () => {
  const backup = path.join(
    "C:\\LabSphere",
    "backup-auth-reset-" + new Date().toISOString().replace(/[:.]/g, "-")
  );

  fs.mkdirSync(backup, { recursive: true });

  const client = new MongoClient("mongodb://127.0.0.1:27017");

  try {
    await client.connect();
    const db = client.db("labsphere");
    const collections = await db.listCollections().toArray();
    const report = [];

    for (const item of collections) {
      const collection = db.collection(item.name);
      const documents = await collection.find({}).toArray();
      const file = path.join(backup, item.name + ".json");

      fs.writeFileSync(file, EJSON.stringify(documents, null, 2));

      report.push({
        collection: item.name,
        documents: documents.length,
        file
      });

      console.log(item.name + ": " + documents.length + " documents backed up");
    }

    fs.writeFileSync(
      path.join(backup, "backup-report.json"),
      JSON.stringify(report, null, 2)
    );

    console.log("\nBACKUP COMPLETED");
    console.log("Location: " + backup);
  } catch (error) {
    console.error("BACKUP FAILED:", error.message);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
})();
