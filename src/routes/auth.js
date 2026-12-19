
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const rateLimit = require("express-rate-limit");
const User = require("../models/User");
const {
  verifyGoogleIdToken,
  verifyMicrosoftIdToken
} = require("../services/oauthProviders");

const router = express.Router();

const ALLOWED_USER_TYPES = [
  "student",
  "researcher",
  "educator",
  "mentor_applicant",
  "other"
];

router.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests. Please try again later." }
}));

function createToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return jwt.sign(
    { userId: user._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "30d" }
  );
}

function createOAuthOnboardingToken(identity) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return jwt.sign(
    {
      purpose: "oauth-onboarding",
      provider: identity.provider,
      providerId: identity.providerId,
      email: identity.email,
      name: identity.name || ""
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );
}

function getOAuthOnboardingIdentity(token) {
  try {
    if (!token || !process.env.JWT_SECRET) return null;

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (
      decoded.purpose !== "oauth-onboarding" ||
      !["google", "microsoft"].includes(decoded.provider) ||
      typeof decoded.providerId !== "string" ||
      !decoded.providerId ||
      typeof decoded.email !== "string" ||
      !decoded.email
    ) {
      return null;
    }

    return {
      provider: decoded.provider,
      providerId: decoded.providerId,
      email: decoded.email.trim().toLowerCase(),
      name: typeof decoded.name === "string" ? decoded.name : ""
    };
  } catch {
    return null;
  }
}

function safeUser(user) {
  return {
    id: user._id,
    name: user.name,
    username: user.username,
    email: user.email,
    phoneE164: user.phoneE164 || null,
    userType: user.userType,
    role: user.role,
    plan: user.plan,
    isActive: user.isActive,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified
  };
}

function normalizePhone(phone, callingCode) {
  const raw = String(phone || "").trim();

  if (!raw) {
    throw new Error("A mobile number is required.");
  }

  let fullNumber;

  if (raw.startsWith("+")) {
    fullNumber = "+" + raw.replace(/\D/g, "");
  } else {
    const code = String(callingCode || "+91").trim();

    if (!/^\+\d{1,4}$/.test(code)) {
      throw new Error("Invalid country calling code.");
    }

    fullNumber = code + raw.replace(/\D/g, "");
  }

  const digits = fullNumber.replace(/\D/g, "");

  if (digits.length < 6 || digits.length > 15) {
    throw new Error("Enter a valid mobile number.");
  }

  return fullNumber;
}

function createTransporter() {
  if (
    !process.env.SMTP_HOST ||
    !process.env.SMTP_USER ||
    !process.env.SMTP_PASS ||
    !process.env.EMAIL_FROM
  ) {
    throw new Error("Email service is not configured.");
  }

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
}

async function sendEmail(to, subject, html) {
  await createTransporter().sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    html
  });
}

// PUBLIC REGISTRATION DISABLED.
// New accounts must complete verified OAuth onboarding.
router.post("/register", (req, res) => {
  return res.status(410).json({
    message: "Account creation is available through Google sign-up."
  });
});

// PASSWORD LOGIN FOR EXISTING ACCOUNTS
router.post("/login", async (req, res) => {
  try {
    const identifier = String(
      req.body.email ||
      req.body.username ||
      req.body.identifier ||
      ""
    ).trim().toLowerCase();

    const password = req.body.password;

    if (!identifier || typeof password !== "string" || !password) {
      return res.status(400).json({
        message: "Enter your email or username and password."
      });
    }

    const user = await User.findOne({
      $or: [
        { email: identifier },
        { username: identifier }
      ]
    }).select("+passwordHash");

    if (!user) {
      return res.status(401).json({
        message: "Invalid credentials. If you use Google sign-in, continue with Google."
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        message: "This account is inactive. Contact LabSphere support."
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email, username or password."
      });
    }

    user.lastLoginAt = new Date();
    await user.save();

    return res.json({
      message: "Login successful.",
      token: createToken(user),
      user: safeUser(user)
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      message: "Login failed. Please try again."
    });
  }
});

// COMPLETE GOOGLE OR MICROSOFT PROFILE.
// The permanent user record is created only here.
router.post("/oauth/onboarding/complete", async (req, res) => {
  try {
    const identity = getOAuthOnboardingIdentity(
      req.body.onboardingToken
    );

    if (!identity) {
      return res.status(401).json({
        message: "Your registration session expired. Please sign in with Google again."
      });
    }

    const name = String(req.body.name || identity.name || "").trim();
    const username = String(req.body.username || "")
      .trim()
      .toLowerCase();
    const userType = String(req.body.userType || "").trim();

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({
        message: "Enter your full name."
      });
    }

    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      return res.status(400).json({
        message: "Username must be 3-30 characters using letters, numbers or underscores."
      });
    }

    if (!ALLOWED_USER_TYPES.includes(userType)) {
      return res.status(400).json({
        message: "Select a valid account type."
      });
    }

    let phone;

    try {
      phone = normalizePhone(
        req.body.phoneE164 || req.body.phone,
        req.body.callingCode
      );
    } catch (error) {
      return res.status(400).json({
        message: error.message
      });
    }

    const providerField = identity.provider === "google"
      ? "googleId"
      : "microsoftId";

    const existingEmail = await User.findOne({
      email: identity.email
    });

    if (existingEmail) {
      return res.status(409).json({
        message: "An account with this email already exists. Please sign in instead."
      });
    }

    const existingUsername = await User.findOne({ username });

    if (existingUsername) {
      return res.status(409).json({
        message: "That username is already taken."
      });
    }

    const existingPhone = await User.findOne({
      phoneE164: phone
    });

    if (existingPhone) {
      return res.status(409).json({
        message: "That mobile number is already registered."
      });
    }

    const user = await User.create({
      name,
      username,
      email: identity.email,
      callingCode: req.body.callingCode || "+91",
      phoneE164: phone,
      userType,
      [providerField]: identity.providerId,
      isEmailVerified: true,
      isPhoneVerified: false,
      role: "user",
      plan: "free",
      isActive: true,
      lastLoginAt: new Date()
    });

    return res.status(201).json({
      message: "Your LabSphere account has been created successfully.",
      token: createToken(user),
      user: safeUser(user)
    });
  } catch (error) {
    console.error("OAuth onboarding completion error:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "That email, username or mobile number is already registered."
      });
    }

    return res.status(500).json({
      message: "Could not complete registration. Please try again."
    });
  }
});

// VERIFY SOCIAL IDENTITY AND HANDLE EXISTING OR NEW ACCOUNTS.
async function handleVerifiedOAuth(identity, res) {
  if (
    !identity ||
    identity.emailVerified !== true ||
    !identity.providerId ||
    !identity.email ||
    !["google", "microsoft"].includes(identity.provider)
  ) {
    return res.status(403).json({
      message: "A verified Google or Microsoft email is required."
    });
  }

  const providerField = identity.provider === "google"
    ? "googleId"
    : "microsoftId";

  const cleanEmail = String(identity.email).trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({
      message: "The provider returned an invalid email address."
    });
  }

  let user = await User.findOne({
    [providerField]: identity.providerId
  });

  if (!user) {
    user = await User.findOne({ email: cleanEmail });

    if (user) {
      if (
        user[providerField] &&
        user[providerField] !== identity.providerId
      ) {
        return res.status(409).json({
          message: "This account is already linked to a different provider identity."
        });
      }

      user[providerField] = identity.providerId;
      user.isEmailVerified = true;

      if (!user.isActive) {
        return res.status(403).json({
          message: "This account is inactive. Contact LabSphere support."
        });
      }

      user.lastLoginAt = new Date();
      await user.save();

      return res.json({
        message: "Social sign-in successful.",
        token: createToken(user),
        user: safeUser(user)
      });
    }

    const onboardingToken = createOAuthOnboardingToken({
      provider: identity.provider,
      providerId: identity.providerId,
      email: cleanEmail,
      name: identity.name || ""
    });

    return res.json({
      message: "Your provider account is verified. Complete your LabSphere profile.",
      requiresOAuthOnboarding: true,
      requiresProfileCompletion: true,
      onboardingToken,
      profileName: identity.name || "",
      profileEmail: cleanEmail
    });
  }

  if (!user.isActive) {
    return res.status(403).json({
      message: "This account is inactive. Contact LabSphere support."
    });
  }

  user.isEmailVerified = true;
  user.lastLoginAt = new Date();
  await user.save();

  return res.json({
    message: "Social sign-in successful.",
    token: createToken(user),
    user: safeUser(user)
  });
}

// GOOGLE SIGN-IN AND SIGN-UP
router.post("/google", async (req, res) => {
  try {
    const identity = await verifyGoogleIdToken(req.body.idToken);

    return await handleVerifiedOAuth(identity, res);
  } catch (error) {
    console.error("Google sign-in error:", error.message);

    return res.status(401).json({
      message: error.message || "Google sign-in could not be verified."
    });
  }
});

// MICROSOFT SIGN-IN AND SIGN-UP
router.post("/microsoft", async (req, res) => {
  try {
    const identity = await verifyMicrosoftIdToken(req.body.idToken);

    return await handleVerifiedOAuth(identity, res);
  } catch (error) {
    console.error("Microsoft sign-in error:", error.message);

    return res.status(401).json({
      message: error.message || "Microsoft sign-in could not be verified."
    });
  }
});

// FORGOT PASSWORD
router.post("/forgot-password", async (req, res) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();

    if (!email) {
      return res.status(400).json({
        message: "Email is required."
      });
    }

    const genericMessage =
      "If an account exists with that email, password reset instructions will be sent.";

    const user = await User.findOne({ email });

    if (!user) {
      return res.json({ message: genericMessage });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");

    user.passwordResetHash = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");

    user.passwordResetExpiresAt = new Date(
      Date.now() + 30 * 60 * 1000
    );

    await user.save();

    const frontendUrl = (
      process.env.FRONTEND_URL || "http://localhost:3000"
    ).replace(/\/$/, "");

    const resetLink =
      `${frontendUrl}/reset?token=${encodeURIComponent(resetToken)}`;

    await sendEmail(
      email,
      "Reset your LabSphere password",
      `<div style="font-family:Arial,sans-serif">
        <h2>LabSphere password reset</h2>
        <p>Use the link below to reset your password. It expires in 30 minutes.</p>
        <p><a href="${resetLink}">Reset my password</a></p>
        <p>If you did not request this, ignore this email.</p>
      </div>`
    );

    return res.json({ message: genericMessage });
  } catch (error) {
    console.error("Forgot password error:", error.message);

    return res.status(503).json({
      message: "Password reset email could not be sent. Please try again later."
    });
  }
});

// RESET PASSWORD
router.post("/reset-password", async (req, res) => {
  try {
    const token = String(req.body.token || "");
    const password = req.body.password;

    if (
      !token ||
      typeof password !== "string" ||
      password.length < 10
    ) {
      return res.status(400).json({
        message: "A valid reset token and a password of at least 10 characters are required."
      });
    }

    const resetHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const user = await User.findOne({
      passwordResetHash: resetHash,
      passwordResetExpiresAt: { $gt: new Date() }
    }).select("+passwordResetHash +passwordResetExpiresAt");

    if (!user) {
      return res.status(400).json({
        message: "Password reset link is invalid or expired."
      });
    }

    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordResetHash = undefined;
    user.passwordResetExpiresAt = undefined;

    await user.save();

    return res.json({
      message: "Password reset successful. You can now log in."
    });
  } catch (error) {
    console.error("Reset password error:", error.message);

    return res.status(500).json({
      message: "Password reset failed. Please try again."
    });
  }
});

module.exports = router;
