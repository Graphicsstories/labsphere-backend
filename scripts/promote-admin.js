
require("dotenv").config();

const mongoose = require("mongoose");
const readline = require("readline");
const User = require("../src/models/User");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

async function main() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing from .env");
    }

    const email = await new Promise(resolve => {
      rl.question("Enter the verified admin email: ", resolve);
    });

    const cleanEmail = email.trim().toLowerCase();

    await mongoose.connect(process.env.MONGODB_URI);

    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      throw new Error("No account found with that email.");
    }

    if (!user.isEmailVerified || !user.isActive) {
      throw new Error("Account must be verified and active.");
    }

    if (user.role === "superadmin") {
      console.log("This account is already a superadmin. No changes made.");
      return;
    }

    if (user.role === "admin") {
      console.log("This account already has the admin role.");
      return;
    }

    user.role = "admin";
    await user.save();

    console.log("SUCCESS: Admin role assigned.");
    console.log("Email:", user.email);
    console.log("Role:", user.role);
  } catch (error) {
    console.error("ERROR:", error.message);
    process.exitCode = 1;
  } finally {
    rl.close();
    await mongoose.disconnect().catch(() => {});
  }
}

main();
