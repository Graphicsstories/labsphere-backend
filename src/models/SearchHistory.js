
const mongoose = require("mongoose");

const searchHistorySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  query: {
    type: String,
    required: true,
    trim: true,
    maxlength: 500
  },

  category: {
    type: String,
    default: "All Science"
  },

  source: {
    type: String,
    enum: ["search", "exal"],
    default: "search"
  },

  searchedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

searchHistorySchema.index({ user: 1, searchedAt: -1 });

module.exports = mongoose.model("SearchHistory", searchHistorySchema);
