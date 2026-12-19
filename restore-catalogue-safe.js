const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { EJSON } = require("bson");

const backupSource = "C:\\LabSphere\\backups\\auth-redesign-20261215-114556\\database";
const backupRoot = "C:\\LabSphere\\backups";
const expectedAdmin = "petersparkers2025@gmail.com";

const resources = [
  { name: "projects", file: "projects.json", count: 129, Model: require("./src/models/Project") },
  { name: "instruments", file: "instruments.json", count: 50, Model: require("./src/models/Instrument") },
  { name: "articles", file: "articles.json", count: 100, Model: require("./src/models/Article") }
];

async function main() {
  let connected = false;
  let restoreStarted = false;
  let backupDir;

  try {
    if (!fs.existsSync(backupSource)) throw new Error("Source backup folder not found.");

    const prepared = [];

    for (const item of resources) {
      const filePath = path.join(backupSource, item.file);
      if (!fs.existsSync(filePath)) throw new Error("Missing source file: " + filePath);

      const records = EJSON.parse(fs.readFileSync(filePath, "utf8"));
      if (!Array.isArray(records) || records.length !== item.count) {
        throw new Error(`${item.name}: expected ${item.count} records; found ${records?.length}`);
      }

      const ids = records.map(record => String(record._id));
      if (ids.some(id => !id || id === "undefined") || new Set(ids).size !== ids.length) {
        throw new Error(`${item.name}: missing or duplicate record IDs.`);
      }

      if (records.some(record => record.isPublished !== true)) {
        throw new Error(`${item.name}: unpublished records found; restore stopped.`);
      }

      for (const record of records) {
        await new item.Model(record).validate();
      }

      prepared.push({ ...item, records });
      console.log(`SOURCE OK: ${item.name} — ${records.length} published records`);
    }

    await mongoose.connect("mongodb://127.0.0.1:27017/labsphere");
    connected = true;

    const db = mongoose.connection.db;
    const admin = await db.collection("users").findOne({
      email: expectedAdmin,
      role: "admin"
    });

    if (!admin) throw new Error("Expected admin account not found. Nothing restored.");

    const userCount = await db.collection("users").countDocuments();
    if (userCount !== 1) throw new Error(`Expected exactly 1 user; found ${userCount}. Nothing restored.`);

    for (const item of prepared) {
      const existing = await db.collection(item.Model.collection.name).countDocuments();
      if (existing !== 0) {
        throw new Error(`${item.name} is not empty (${existing} records). Nothing restored.`);
      }
    }

    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    backupDir = path.join(backupRoot, "before-catalogue-restore-" + stamp);
    fs.mkdirSync(backupDir, { recursive: true });

    const collections = await db.listCollections().toArray();
    for (const collection of collections) {
      const docs = await db.collection(collection.name).find({}).toArray();
      fs.writeFileSync(
        path.join(backupDir, collection.name + ".json"),
        EJSON.stringify(docs, null, 2)
      );
    }

    console.log("CURRENT DATABASE BACKUP:", backupDir);
    console.log("ADMIN ACCOUNT VERIFIED:", admin.email, admin.role);
    console.log("Starting catalogue restore...");

    restoreStarted = true;

    for (const item of prepared) {
      await item.Model.insertMany(item.records, { ordered: true });
      console.log(`RESTORED: ${item.name} — ${item.records.length}`);
    }

    for (const item of prepared) {
      const total = await db.collection(item.Model.collection.name).countDocuments();
      const published = await db.collection(item.Model.collection.name).countDocuments({ isPublished: true });

      if (total !== item.count || published !== item.count) {
        throw new Error(`${item.name}: verification failed (total ${total}, published ${published}).`);
      }

      console.log(`VERIFIED: ${item.name} — ${total} total, ${published} published`);
    }

    const finalUsers = await db.collection("users").countDocuments();
    const finalAdmin = await db.collection("users").findOne({ email: expectedAdmin, role: "admin" });

    if (finalUsers !== 1 || !finalAdmin) {
      throw new Error("Admin account verification failed after restore.");
    }

    console.log("\nSUCCESS: 279 catalogue records restored.");
    console.log("SUCCESS: Admin account preserved.");
    console.log("Recovery backup:", backupDir);
  } catch (error) {
    console.error("\nRESTORE ERROR:", error.message);

    if (connected && restoreStarted) {
      console.error("Rolling back the three catalogue collections...");
      for (const item of resources) {
        await mongoose.connection.db.collection(item.Model.collection.name).deleteMany({});
      }
      console.error("Catalogue rollback completed. The pre-restore backup was retained.");
    }

    process.exitCode = 1;
  } finally {
    if (connected) await mongoose.disconnect();
  }
}

main();
