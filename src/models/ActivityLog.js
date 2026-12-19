
const mongoose = require("mongoose");

const activityLogSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    index: true
  },

  action: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },

  description: {
    type: String,
    default: "",
    maxlength: 1000
  },

  resourceType: {
    type: String,
    default: "general"
  },

  resourceId: {
    type: String,
    default: null
  }

}, {
  timestamps: true
});

activityLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("ActivityLog", activityLogSchema);
