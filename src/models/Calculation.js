
const mongoose = require("mongoose");

const calculationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  calculatorType: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },

  formula: {
    type: String,
    default: ""
  },

  inputs: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },

  result: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },

  unit: {
    type: String,
    default: ""
  },

  notes: {
    type: String,
    default: "",
    maxlength: 2000
  }

}, {
  timestamps: true
});

calculationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Calculation", calculationSchema);
