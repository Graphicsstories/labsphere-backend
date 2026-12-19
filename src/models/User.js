
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2
  },

  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },

  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },

  callingCode: {
    type: String,
    default: "+91"
  },

  phoneE164: {
    type: String,
    default: null
  },

  userType: {
    type: String,
    enum: ["student", "researcher", "educator", "mentor_applicant", "other"],
    required: true
  },

  role: {
    type: String,
    enum: ["user", "admin", "superadmin"],
    default: "user"
  },

  plan: {
    type: String,
    enum: ["free", "premium"],
    default: "free"
  },

  isActive: {
    type: Boolean,
    default: true
  },

  lastLoginAt: {
    type: Date,
    default: null
  },

  passwordHash: {
    type: String,
    required: false,
    select: false
  },

  googleId: {
    type: String,
    default: null
  },

  microsoftId: {
    type: String,
    default: null
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },

  isPhoneVerified: {
    type: Boolean,
    default: false
  },

  // Signup email OTP
  emailOtpHash: {
    type: String,
    select: false
  },
  emailOtpExpiresAt: {
    type: Date,
    select: false
  },
  emailOtpResendAfter: {
    type: Date,
    select: false
  },
  emailOtpAttempts: {
    type: Number,
    default: 0,
    select: false
  },

  // Signup mobile OTP
  phoneOtpHash: {
    type: String,
    select: false
  },
  phoneOtpExpiresAt: {
    type: Date,
    select: false
  },
  phoneOtpResendAfter: {
    type: Date,
    select: false
  },
  phoneOtpAttempts: {
    type: Number,
    default: 0,
    select: false
  },

  // Login re-verification after 30 days
  loginVerificationPending: {
    type: Boolean,
    default: false
  },
  loginEmailVerified: {
    type: Boolean,
    default: false
  },
  loginVerificationStartedAt: {
    type: Date,
    default: null
  },

  loginEmailOtpHash: {
    type: String,
    select: false
  },
  loginEmailOtpExpiresAt: {
    type: Date,
    select: false
  },
  loginEmailOtpAttempts: {
    type: Number,
    default: 0,
    select: false
  },

  loginPhoneOtpHash: {
    type: String,
    select: false
  },
  loginPhoneOtpExpiresAt: {
    type: Date,
    select: false
  },
  loginPhoneOtpAttempts: {
    type: Number,
    default: 0,
    select: false
  },

  passwordResetHash: {
    type: String,
    select: false
  },
  passwordResetExpiresAt: {
    type: Date,
    select: false
  }

}, {
  timestamps: true
});


userSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: "string" } } }
);

userSchema.index(
  { microsoftId: 1 },
  { unique: true, partialFilterExpression: { microsoftId: { $type: "string" } } }
);
module.exports = mongoose.model("User", userSchema);




