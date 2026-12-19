
const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  subscription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Subscription",
    default: null
  },

  provider: {
    type: String,
    required: true
  },

  transactionId: {
    type: String,
    required: true,
    trim: true
  },

  amount: {
    type: Number,
    required: true,
    min: 0
  },

  currency: {
    type: String,
    default: "INR"
  },

  status: {
    type: String,
    enum: ["pending", "successful", "failed", "refunded"],
    default: "pending"
  },

  invoiceNumber: {
    type: String,
    default: null
  },

  paidAt: {
    type: Date,
    default: null
  }

}, {
  timestamps: true
});

paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index(
  { provider: 1, transactionId: 1 },
  { unique: true }
);

module.exports = mongoose.model("Payment", paymentSchema);
