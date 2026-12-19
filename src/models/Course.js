const mongoose = require("mongoose");

const courseSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 300
  },

  description: {
    type: String,
    default: ""
  },

  instructor: {
    type: String,
    default: ""
  },

  organization: {
    type: String,
    default: ""
  },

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

  duration: {
    type: String,
    default: ""
  },

  modules: [{
    title: String,
    description: String,
    lessons: [{
      title: String,
      content: String,
      videoUrl: String,
      resourceUrl: String
    }]
  }],

  prerequisites: [{
    type: String,
    trim: true
  }],

  learningOutcomes: [{
    type: String,
    trim: true
  }],

  thumbnailUrl: {
    type: String,
    default: ""
  },

  courseUrl: {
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

courseSchema.index({
  title: "text",
  description: "text",
  tags: "text"
});

module.exports = mongoose.model("Course", courseSchema);