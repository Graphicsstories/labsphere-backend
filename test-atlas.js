const { MongoClient } = require("mongodb");

async function testAtlas() {
  const uri = process.env.ATLAS_URI;

  if (!uri) {
    console.log("ERROR: Atlas connection string is missing.");
    process.exitCode = 1;
    return;
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 20000
  });

  try {
    await client.connect();
    await client.db("admin").command({ ping: 1 });
    console.log("SUCCESS: ATLAS CONNECTED");
    console.log("Database: labsphere");
  } catch (error) {
    console.log("ATLAS CONNECTION FAILED:", error.message);
    process.exitCode = 1;
  } finally {
    await client.close().catch(() => {});
  }
}

testAtlas();
