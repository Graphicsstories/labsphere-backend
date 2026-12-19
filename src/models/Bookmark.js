
const mongoose = require("mongoose");

const bookmarkSchema = new mongoose.Schema({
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
    maxlength: 500
  },

  url: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2048
  },

  description: {
    type: String,
    default: "",
    maxlength: 2000
  },

  category: {
    type: String,
    default: "Research"
  },

  source: {
    type: String,
    enum: ["article", "experiment", "tool", "course", "other"],
    default: "other"
  }

}, {
  timestamps: true
});

bookmarkSchema.index(
  { user: 1, url: 1 },
  { unique: true }
);

module.exports = mongoose.model("Bookmark", bookmarkSchema);
