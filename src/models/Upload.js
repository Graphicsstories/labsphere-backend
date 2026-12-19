
const mongoose = require("mongoose");

const uploadSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  originalName: {
    type: String,
    required: true,
    trim: true
  },

  fileName: {
    type: String,
    required: true,
    trim: true
  },

  fileUrl: {
    type: String,
    required: true,
    trim: true
  },

  storageProvider: {
    type: String,
    enum: ["local", "cloud"],
    default: "local"
  },

  mimeType: {
    type: String,
    default: ""
  },

  fileSize: {
    type: Number,
    required: true,
    min: 0
  },

  category: {
    type: String,
    enum: [
      "experiment",
      "project",
      "research",
      "course",
      "result",
      "profile",
      "other"
    ],
    default: "other",
    index: true
  },

  description: {
    type: String,
    default: ""
  },

  relatedResource: {
    resourceType: {
      type: String,
      default: ""
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    }
  },

  caption: {
    type: String,
    trim: true,
    maxlength: 500,
    default: ""
  },

  isPublic: {
    type: Boolean,
    default: false,
    index: true
  },

  moderationStatus: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "pending",
    index: true
  },

  moderatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },

  moderatedAt: {
    type: Date,
    default: null
  },

  moderationNote: {
    type: String,
    default: ""
  }

}, {
  timestamps: true
});

uploadSchema.index({ user: 1, createdAt: -1 });
uploadSchema.index({
  "relatedResource.resourceType": 1,
  "relatedResource.resourceId": 1,
  isPublic: 1,
  moderationStatus: 1
});

module.exports = mongoose.model("Upload", uploadSchema);
