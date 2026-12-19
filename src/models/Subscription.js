
const mongoose = require("mongoose");

const subscriptionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  plan: {
    type: String,
    enum: ["free", "premium"],
    required: true,
    default: "free"
  },

  status: {
    type: String,
    enum: ["active", "pending", "cancelled", "expired", "failed"],
    default: "active"
  },

  startDate: {
    type: Date,
    default: Date.now
  },

  endDate: {
    type: Date,
    default: null
  },

  paymentProvider: {
    type: String,
    default: null
  },

  transactionId: {
    type: String,
    default: null
  },

  amount: {
    type: Number,
    min: 0,
    default: 0
  },

  currency: {
    type: String,
    default: "INR"
  }

}, {
  timestamps: true
});

subscriptionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Subscription", subscriptionSchema);
