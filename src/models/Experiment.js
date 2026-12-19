
const mongoose = require("mongoose");

const experimentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 300
  },

  aim: {
    type: String,
    default: ""
  },

  principle: {
    type: String,
    default: ""
  },

  procedure: [{
    type: String,
    trim: true
  }],

  instruments: [{
    type: String,
    trim: true
  }],

  materials: [{
    type: String,
    trim: true
  }],

  safetyInformation: [{
    type: String,
    trim: true
  }],

  observations: {
    type: String,
    default: ""
  },

  results: {
    type: String,
    default: ""
  },

  category: {
    type: String,
    default: "General"
  },

  status: {
    type: String,
    enum: ["planned", "in_progress", "completed", "archived"],
    default: "planned"
  }

}, {
  timestamps: true
});

experimentSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Experiment", experimentSchema);
