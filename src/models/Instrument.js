
const mongoose = require("mongoose");

// Reusable image metadata
const imageSchema = new mongoose.Schema({
  title: { type: String, default: "", trim: true },
  url: { type: String, default: "", trim: true },
  caption: { type: String, default: "" },
  altText: { type: String, default: "" },

  imageType: {
    type: String,
    enum: [
      "instrument",
      "component",
      "labelled_diagram",
      "working_principle",
      "sample_loading",
      "output",
      "maintenance",
      "safety",
      "other"
    ],
    default: "other"
  },

  source: { type: String, default: "" },
  license: { type: String, default: "" },
  attribution: { type: String, default: "" },
  verified: { type: Boolean, default: false }
}, { _id: false });

// Reusable video metadata
const videoSchema = new mongoose.Schema({
  title: { type: String, default: "", trim: true },
  url: { type: String, default: "", trim: true },
  provider: { type: String, default: "" },
  duration: { type: String, default: "" },

  videoType: {
    type: String,
    enum: [
      "demonstration",
      "working_principle",
      "operation",
      "maintenance",
      "safety",
      "tutorial",
      "other"
    ],
    default: "other"
  },

  source: { type: String, default: "" },
  license: { type: String, default: "" },
  attribution: { type: String, default: "" },
  verified: { type: Boolean, default: false }
}, { _id: false });

const instrumentSchema = new mongoose.Schema({
  relatedArticles: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Article"
  }],
  relatedProjects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Project"
  }],

  name: {
    type: String,
    required: true,
    trim: true,
    unique: true,
    maxlength: 200
  },

  description: { type: String, default: "" },
  principle: { type: String, default: "" },
  workingMechanism: { type: String, default: "" },

  applications: [{
    type: String,
    trim: true
  }],

  components: [{
    type: String,
    trim: true
  }],

  operatingProcedure: [{
    type: String,
    trim: true
  }],

  safetyPrecautions: [{
    type: String,
    trim: true
  }],

  maintenance: [{
    type: String,
    trim: true
  }],

  category: {
    type: String,
    default: "General",
    index: true
  },

  // Legacy single-image field retained
  imageUrl: {
    type: String,
    default: ""
  },

  // Legacy single-video field retained
  videoUrl: {
    type: String,
    default: ""
  },

  // Multiple instrument images and diagrams
  images: {
    type: [imageSchema],
    default: []
  },

  // Multiple instrument videos
  videos: {
    type: [videoSchema],
    default: []
  },

  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],

  isPublished: {
    type: Boolean,
    default: false,
    index: true
  }

}, {
  timestamps: true
});

instrumentSchema.index({
  name: "text",
  description: "text",
  tags: "text"
});

module.exports = mongoose.model("Instrument", instrumentSchema);
