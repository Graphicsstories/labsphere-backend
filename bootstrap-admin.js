const mongoose = require("mongoose");
const fs = require("fs");

(async () => {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/labsphere");

    const users = mongoose.connection.db.collection("users");
    const email = "petersparkers2025@gmail.com";

    const user = await users.findOne({ email });

    if (!user) {
      throw new Error("Account not found. No changes made.");
    }

    console.log("ACCOUNT FOUND:");
    console.log({
      name: user.name,
      username: user.username,
      email: user.email,
      previousRole: user.role,
      previousVerification: user.isEmailVerified
    });

    const backupPath =
      "C:\\LabSphere\\backend\\user-before-admin-bootstrap.json";

    fs.writeFileSync(
      backupPath,
      JSON.stringify(user, null, 2),
      "utf8"
    );

    const result = await users.updateOne(
      { _id: user._id },
      {
        $set: {
          role: "admin",
          isEmailVerified: true
        },
        $unset: {
          emailOtpHash: "",
          emailOtpExpiresAt: "",
          emailOtpResendAfter: "",
          emailOtpAttempts: ""
        }
      }
    );

    const updated = await users.findOne(
      { _id: user._id },
      {
        projection: {
          name: 1,
          username: 1,
          email: 1,
          role: 1,
          isEmailVerified: 1,
          isActive: 1
        }
      }
    );

    console.log("\nUPDATED ACCOUNT:");
    console.log(JSON.stringify(updated, null, 2));
    console.log("\nBACKUP:", backupPath);
    console.log("MODIFIED DOCUMENTS:", result.modifiedCount);

  } catch (error) {
    console.error("ERROR:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
