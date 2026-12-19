
const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  role: {
    type: String,
    enum: ["user", "assistant"],
    required: true
  },

  content: {
    type: String,
    required: true,
    maxlength: 50000
  },

  sources: [{
    title: String,
    url: String,
    provider: String,
    cited: Boolean
  }],

  createdAt: {
    type: Date,
    default: Date.now
  }
}, {
  _id: true
});

const conversationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },

  title: {
    type: String,
    default: "New EXAL conversation",
    maxlength: 300
  },

  messages: {
    type: [messageSchema],
    default: []
  },

  lastMessageAt: {
    type: Date,
    default: Date.now
  }

}, {
  timestamps: true
});

conversationSchema.index({ user: 1, lastMessageAt: -1 });

module.exports = mongoose.model("Conversation", conversationSchema);
