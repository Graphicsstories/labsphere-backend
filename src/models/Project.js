const mongoose = require("mongoose");

// Reusable image metadata
const imageSchema = new mongoose.Schema({
  title: { type: String, default: "" },
  url: { type: String, default: "" },
  caption: { type: String, default: "" },
  altText: { type: String, default: "" },
  imageType: {
    type: String,
    enum: [
      "setup",
      "materials",
      "workflow_diagram",
      "procedure",
      "expected_result",
      "observation",
      "control_result",
      "interpretation",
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
  title: { type: String, default: "" },
  url: { type: String, default: "" },
  provider: { type: String, default: "" },
  duration: { type: String, default: "" },
  videoType: {
    type: String,
    enum: [
      "demonstration",
      "procedure",
      "result_interpretation",
      "working_principle",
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

const projectSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 300
  },

  slug: {
    type: String,
    trim: true,
    lowercase: true,
    unique: true,
    sparse: true
  },
  datasetId: {
    type: String,
    trim: true,
    uppercase: true,
    unique: true,
    sparse: true,
    immutable: true
  },

  description: {
    type: String,
    default: ""
  },

  aim: {
    type: String,
    default: ""
  },

  principle: {
    type: String,
    default: ""
  },

  methodology: [{
    type: String,
    trim: true
  }],

  // Structured procedure with multiple media items per step.
  // Legacy imageUrl and videoUrl are retained.
  procedureSteps: [{
    stepNumber: {
      type: Number,
      default: 1
    },
    title: {
      type: String,
      trim: true,
      default: ""
    },
    instructions: {
      type: String,
      default: ""
    },
    duration: {
      type: String,
      default: ""
    },
    imageUrl: {
      type: String,
      default: ""
    },
    videoUrl: {
      type: String,
      default: ""
    },
    images: {
      type: [imageSchema],
      default: []
    },
    videos: {
      type: [videoSchema],
      default: []
    },
    caution: {
      type: String,
      default: ""
    }
  }],

  relatedInstruments: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Instrument"
  }],

  relatedArticles: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Article"
  }],

  instruments: [{
    type: String,
    trim: true
  }],

  instrumentGuides: [{
    name: {
      type: String,
      trim: true,
      default: ""
    },
    purpose: {
      type: String,
      default: ""
    },
    handling: {
      type: String,
      default: ""
    },
    safety: {
      type: String,
      default: ""
    },
    maintenance: {
      type: String,
      default: ""
    }
  }],

  materials: [{
    type: String,
    trim: true
  }],

  reagentDetails: [{
    name: {
      type: String,
      trim: true,
      default: ""
    },
    quantity: {
      type: String,
      default: ""
    },
    purpose: {
      type: String,
      default: ""
    },
    safetyNotes: {
      type: String,
      default: ""
    }
  }],

  formulas: [{
    name: String,
    expression: String,
    explanation: String
  }],

  advantages: [{
    type: String
  }],

  limitations: [{
    type: String
  }],

  results: {
    type: String,
    default: ""
  },

  // Each observation can contain multiple images.
  observations: [{
    title: {
      type: String,
      default: ""
    },
    description: {
      type: String,
      default: ""
    },
    interpretation: {
      type: String,
      default: ""
    },
    images: {
      type: [imageSchema],
      default: []
    }
  }],

  safetyPrecautions: [{
    type: String,
    trim: true
  }],

  category: {
    type: String,
    default: "General",
    index: true
  },

  difficulty: {
    type: String,
    enum: ["beginner", "intermediate", "advanced"],
    default: "beginner"
  },

  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],

  // Main project gallery
  images: {
    type: [imageSchema],
    default: []
  },

  videos: {
    type: [videoSchema],
    default: []
  },

  // Illustrative expected-result reference images.
  // These are not actual learner-submitted results.
  resultImages: {
    type: [imageSchema],
    default: []
  },

  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null
  },

  isPublished: {
    type: Boolean,
    default: false,
    index: true
  }

}, {
  timestamps: true
});

projectSchema.index({
  title: "text",
  description: "text",
  tags: "text"
});

projectSchema.index({
  category: 1,
  isPublished: 1
});

module.exports = mongoose.model("Project", projectSchema);
