
const mongoose = require("mongoose");

const articleSchema = new mongoose.Schema({
  relatedProjects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Project"
  }],
  relatedInstruments: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: "Instrument"
  }],

  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 500
  },

  abstract: {
    type: String,
    default: ""
  },

  authors: [{
    type: String,
    trim: true
  }],

  journal: {
    type: String,
    default: ""
  },

  publicationDate: {
    type: Date,
    default: null
  },

  doi: {
    type: String,
    default: "",
    trim: true
  },

  url: {
    type: String,
    required: true,
    trim: true
  },

  source: {
    type: String,
    enum: ["PubMed", "Europe PMC", "NCBI", "Other"],
    default: "Other"
  },

  category: {
    type: String,
    default: "General",
    index: true
  },

  keywords: [{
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

articleSchema.index({
  title: "text",
  abstract: "text",
  keywords: "text"
});

articleSchema.index({ source: 1, publicationDate: -1 });

module.exports = mongoose.model("Article", articleSchema);

