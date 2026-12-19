require("dotenv").config();
const nodemailer = require("nodemailer");

const required = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "EMAIL_FROM",
  "JWT_SECRET"
];

const missing = required.filter(
  key => !process.env[key] ||
  process.env[key].startsWith("YOUR_") ||
  process.env[key].startsWith("PASTE_")
);

if (missing.length) {
  console.error("Missing or placeholder settings:", missing.join(", "));
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

transporter.verify()
  .then(() => {
    console.log("SUCCESS: Brevo SMTP connection authenticated!");
  })
  .catch(error => {
    console.error("SMTP connection failed:", error.message);
    process.exitCode = 1;
  });
