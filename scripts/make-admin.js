
require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../src/models/User");

async function makeAdmin() {
  try {
    const email = process.argv[2];

    if (!email) {
      throw new Error("Please provide the account email.");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    const user = await User.findOne({
      email: email.toLowerCase().trim()
    });

    if (!user) {
      throw new Error("Account not found.");
    }

    if (!user.isEmailVerified) {
      throw new Error("Email must be verified before admin promotion.");
    }

    if (!user.isActive) {
      throw new Error("Account is disabled. Cannot promote it.");
    }

    user.role = "admin";
    await user.save();

    console.log("Admin promotion successful.");
    console.log("Account:", user.email);
    console.log("Role:", user.role);

  } catch (error) {
    console.error("Admin promotion failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

makeAdmin();
