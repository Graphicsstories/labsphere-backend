require("dotenv").config();
const mongoose = require("mongoose");
const User = require("./src/models/User");

const expectedEmails = [
  "petersparkers2025@gmail.com",
  "rajasekarc0823@gmail.com"
].sort();

(async () => {
  try {
    await mongoose.connect(
      process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/labsphere"
    );

    const users = await User.find({})
      .select("name username email role isActive")
      .lean();

    const actualEmails = users.map(u => u.email).sort();
    const matches =
      users.length === 2 &&
      JSON.stringify(actualEmails) === JSON.stringify(expectedEmails);

    console.log("\n--- AUTH RESET PREFLIGHT ---");
    console.log("Database:", mongoose.connection.name);
    console.log("Accounts found:", users.length);

    users.forEach(u => {
      console.log({
        name: u.name,
        username: u.username,
        email: u.email,
        role: u.role,
        active: u.isActive
      });
    });

    console.log("\nExpected accounts match:", matches ? "YES" : "NO");
    console.log("DRY RUN ONLY — no records were changed.");

    if (!matches) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error("Preflight failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
