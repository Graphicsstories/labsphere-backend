require("dotenv").config();

const fs = require("fs");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline/promises");
const User = require("./src/models/User");

const backupPath = "C:\\LabSphere\\backup-auth-reset-2026-12-15T08-34-06-485Z";
const expectedEmails = [
  "petersparkers2025@gmail.com",
  "rajasekarc0823@gmail.com"
].sort();

const EXECUTE = process.argv.includes("--execute");
const CONFIRMATION = "DELETE 2 USERS AND CREATE SUPERADMIN";

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;

    if (!input.isTTY || typeof input.setRawMode !== "function") {
      return reject(new Error("Run this script directly in an interactive PowerShell terminal."));
    }

    process.stdout.write(prompt);
    let value = "";

    input.setRawMode(true);
    input.resume();
    input.setEncoding("utf8");

    function finish(error) {
      input.removeListener("data", onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    }

    function onData(char) {
      if (char === "\u0003") return finish(new Error("Cancelled."));
      if (char === "\r" || char === "\n") return finish();
      if (char === "\u007f" || char === "\b") {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    }

    input.on("data", onData);
  });
}

(async () => {
  let connected = false;
  let originalUsers = [];

  try {
    if (!fs.existsSync(backupPath)) {
      throw new Error("Verified backup folder not found. Stopping.");
    }

    await mongoose.connect(
      process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/labsphere"
    );
    connected = true;

    if (mongoose.connection.name !== "labsphere") {
      throw new Error("Wrong database. Expected labsphere.");
    }

    originalUsers = await User.find({})
      .select("+passwordHash")
      .lean();

    const actualEmails = originalUsers.map(u => u.email).sort();

    if (
      originalUsers.length !== 2 ||
      JSON.stringify(actualEmails) !== JSON.stringify(expectedEmails)
    ) {
      throw new Error("Account safety check failed. No changes made.");
    }

    const oldPeter = originalUsers.find(
      u => u.email === "petersparkers2025@gmail.com"
    );

    if (!oldPeter || oldPeter.username !== "peter") {
      throw new Error("Existing Peter account could not be verified. Stopping.");
    }

    console.log("\nPRE-FLIGHT CHECK PASSED");
    console.log("Backup: verified");
    console.log("Database: labsphere");
    console.log("Existing accounts: exactly 2");
    console.log("Replacement: peter / superadmin");
    console.log("Mobile number: will be entered privately during execution");
    console.log("Scientific collections: untouched");

    if (!EXECUTE) {
      console.log("\nDRY RUN ONLY — NO DATABASE CHANGES MADE.");
      console.log("To execute later, use: node superadmin-bootstrap.js --execute");
      return;
    }

    const password = process.env.LABSPHERE_BOOTSTRAP_PASSWORD || "";

    if (password.length < 10) {
      throw new Error("Password must contain at least 10 characters.");
    }

    const phoneInput = process.env.LABSPHERE_BOOTSTRAP_PHONE || "";
    const replacementPhone = "+" + phoneInput.replace(/\D/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(replacementPhone)) {
      throw new Error("Invalid international mobile number.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    let confirmation;
    try {
      confirmation = await rl.question(
        `Type exactly "${CONFIRMATION}" to continue: `
      );
    } finally {
      rl.close();
    }

    if (confirmation !== CONFIRMATION) {
      throw new Error("Confirmation did not match. No changes made.");
    }

    let replacementCreated = false;

    try {
      await User.deleteMany({});

      const created = await User.create({
        name: "Peter Parker",
        username: "peter",
        email: "petersparkers2025@gmail.com",
        callingCode: oldPeter.callingCode || "+91",
        phoneE164: replacementPhone,
        userType: "other",
        role: "superadmin",
        plan: "free",
        isActive: true,
        passwordHash,
        isEmailVerified: false,
        isPhoneVerified: false
      });

      const check = await User.findById(created._id)
        .select("+passwordHash")
        .lean();

      if (
        !check ||
        check.role !== "superadmin" ||
        !check.passwordHash ||
        check.isEmailVerified ||
        check.isPhoneVerified
      ) {
        throw new Error("Replacement account validation failed.");
      }

      replacementCreated = true;
      console.log("\nSUPERADMIN ACCOUNT CREATED.");
      console.log("Username: peter");
      console.log("Role: superadmin");
      console.log("Email verification: pending");
      console.log("Mobile verification: pending");
      console.log("Password: securely hashed; not displayed.");
    } catch (error) {
      if (!replacementCreated) {
        console.error("Creation failed. Attempting account restoration...");

        try {
          await User.deleteMany({});
          await User.insertMany(originalUsers);
          console.log("Original account records restored.");
        } catch (restoreError) {
          console.error("RESTORATION FAILED:", restoreError.message);
          console.error("Keep the verified backup folder unchanged.");
        }
      }

      throw error;
    }
  } catch (error) {
    console.error("\nSTOPPED:", error.message);
    process.exitCode = 1;
  } finally {
    if (connected) await mongoose.disconnect();
  }
})();


