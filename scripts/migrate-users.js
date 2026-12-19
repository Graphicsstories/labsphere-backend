
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../src/models/User");

async function migrateUsers() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is not configured.");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log("Connected to LabSphere database.");

    const roleResult = await User.updateMany(
      { role: { $exists: false } },
      { $set: { role: "user" } }
    );

    const planResult = await User.updateMany(
      { plan: { $exists: false } },
      { $set: { plan: "free" } }
    );

    const activeResult = await User.updateMany(
      { isActive: { $exists: false } },
      { $set: { isActive: true } }
    );

    console.log("User migration completed safely.");
    console.log("Roles added:", roleResult.modifiedCount);
    console.log("Plans added:", planResult.modifiedCount);
    console.log("Active statuses added:", activeResult.modifiedCount);

  } catch (error) {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

migrateUsers();
