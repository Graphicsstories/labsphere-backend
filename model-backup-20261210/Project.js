
const mongoose = require("mongoose");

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

  // Existing simple procedure steps
  methodology: [{
    type: String,
    trim: true
  }],

  // Structured practical procedure builder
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
    caution: {
      type: String,
      default: ""
    }
  }],

  // Existing instrument names
  instruments: [{
    type: String,
    trim: true
  }],

  // Instrument use and handling guidance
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

  // Existing materials list
  materials: [{
    type: String,
    trim: true
  }],

  // Optional detailed reagent/material information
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

  // General expected result
  results: {
    type: String,
    default: ""
  },

  // Detailed observations and interpretation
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

  images: [{
    url: String,
    caption: String
  }],

  videos: [{
    url: String,
    title: String
  }],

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
