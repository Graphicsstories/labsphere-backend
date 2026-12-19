const fs = require("fs");
const path = require("path");
const { MongoClient } = require("mongodb");
const { EJSON } = require("bson");

const LOCAL_URI = "mongodb://127.0.0.1:27017";
const DATABASE = "labsphere";

async function main() {
  if (!process.env.ATLAS_URI?.startsWith("mongodb")) {
    throw new Error("Atlas URI missing. Reconnect in this PowerShell session first.");
  }

  const local = new MongoClient(LOCAL_URI);
  const atlas = new MongoClient(process.env.ATLAS_URI, {
    serverSelectionTimeoutMS: 20000
  });

  const createdCollections = [];
  let atlasDb;

  try {
    await local.connect();
    await atlas.connect();

    const sourceDb = local.db(DATABASE);
    atlasDb = atlas.db(DATABASE);

    await atlas.db("admin").command({ ping: 1 });

    const destination = await atlasDb.listCollections().toArray();

    if (destination.length > 0) {
      throw new Error(
        "Atlas labsphere database is not empty. Migration stopped to protect existing data."
      );
    }

    const collectionInfos = await sourceDb.listCollections().toArray();
    const collections = collectionInfos.filter(
      item => !item.name.startsWith("system.") && item.type !== "view"
    );

    if (!collections.length) {
      throw new Error("No local collections found.");
    }

    const snapshot = [];

    for (const info of collections) {
      const source = sourceDb.collection(info.name);
      const documents = await source.find({}).toArray();
      const indexes = await source.listIndexes().toArray();

      snapshot.push({
        name: info.name,
        documents,
        indexes
      });
    }

    const users = snapshot.find(item => item.name === "users");
    const adminCount = users
      ? users.documents.filter(user => user.role === "admin").length
      : 0;

    if (!users || users.documents.length === 0 || adminCount === 0) {
      throw new Error("Local admin account was not found. Migration stopped.");
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const backupDir = path.join(
      "C:\\LabSphere\\backups",
      "before-atlas-migration-" + timestamp
    );

    fs.mkdirSync(backupDir, { recursive: true });

    for (const item of snapshot) {
      fs.writeFileSync(
        path.join(backupDir, item.name + ".json"),
        EJSON.stringify(item.documents, null, 2)
      );

      fs.writeFileSync(
        path.join(backupDir, item.name + "-indexes.json"),
        EJSON.stringify(item.indexes, null, 2)
      );
    }

    console.log("LOCAL RECOVERY BACKUP:", backupDir);
    console.log("Source collections:", snapshot.length);
    console.log("Local users:", users.documents.length);
    console.log("Local admin accounts:", adminCount);

    for (const item of snapshot) {
      await atlasDb.createCollection(item.name);
      createdCollections.push(item.name);

      const target = atlasDb.collection(item.name);

      for (let i = 0; i < item.documents.length; i += 500) {
        const batch = item.documents.slice(i, i + 500);
        if (batch.length) {
          await target.insertMany(batch, { ordered: true });
        }
      }

      console.log(
        "COPIED:",
        item.name,
        "-",
        item.documents.length,
        "records"
      );
    }

    const indexOptions = [
      "name",
      "unique",
      "sparse",
      "expireAfterSeconds",
      "partialFilterExpression",
      "collation",
      "hidden",
      "weights",
      "default_language",
      "language_override",
      "textIndexVersion",
      "2dsphereIndexVersion",
      "bits",
      "min",
      "max",
      "bucketSize",
      "wildcardProjection"
    ];

    for (const item of snapshot) {
      const target = atlasDb.collection(item.name);

      for (const index of item.indexes) {
        if (index.name === "_id_") continue;

        const options = {};

        for (const key of indexOptions) {
          if (index[key] !== undefined) {
            options[key] = index[key];
          }
        }

        await target.createIndex(index.key, options);
      }
    }

    let sourceTotal = 0;
    let targetTotal = 0;

    for (const item of snapshot) {
      const expected = item.documents.length;
      const actual = await atlasDb.collection(item.name).countDocuments();

      if (actual !== expected) {
        throw new Error(
          item.name + " verification failed. Expected " +
          expected + ", found " + actual
        );
      }

      sourceTotal += expected;
      targetTotal += actual;

      console.log("VERIFIED:", item.name, actual);
    }

    const atlasUsers = atlasDb.collection("users");
    const verifiedUsers = await atlasUsers.countDocuments();
    const verifiedAdmins = await atlasUsers.countDocuments({
      role: "admin"
    });

    if (
      verifiedUsers !== users.documents.length ||
      verifiedAdmins !== adminCount
    ) {
      throw new Error("Atlas user/admin verification failed.");
    }

    console.log("\nMIGRATION SUCCESSFUL");
    console.log("Total local records:", sourceTotal);
    console.log("Total Atlas records:", targetTotal);
    console.log("Admin accounts preserved:", verifiedAdmins);
    console.log("Recovery backup:", backupDir);
    console.log("Local database remains unchanged.");

  } catch (error) {
    console.error("\nMIGRATION ERROR:", error.message);

    if (atlasDb && createdCollections.length) {
      console.log("Removing only collections created by this migration...");
      for (const name of createdCollections) {
        await atlasDb.collection(name).drop().catch(() => {});
      }
      console.log("Partial Atlas migration cleaned up.");
    }

    process.exitCode = 1;
  } finally {
    await local.close();
    await atlas.close();
  }
}

main();
