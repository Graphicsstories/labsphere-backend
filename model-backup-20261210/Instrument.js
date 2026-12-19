const mongoose = require("mongoose");

const instrumentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    unique: true,
    maxlength: 200
  },

  description: {
    type: String,
    default: ""
  },

  principle: {
    type: String,
    default: ""
  },

  workingMechanism: {
    type: String,
    default: ""
  },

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

  imageUrl: {
    type: String,
    default: ""
  },

  videoUrl: {
    type: String,
    default: ""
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