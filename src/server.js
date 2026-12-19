
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const authRoutes = require("./routes/auth");
const adminRoutes = require("./routes/admin");
const databaseRoutes = require("./routes/database");
const communityUploadsRoutes = require("./routes/communityUploads");

const { authenticate } = require("./middleware/auth");

const app = express();

// Middleware
app.use(cors({
  origin: ["http://localhost:3000"],
  credentials: true
}));

app.use(express.json({ limit: "10mb" }));

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/database", databaseRoutes);
app.use("/api/community-uploads", communityUploadsRoutes);

// Account information
app.get("/api/account/me", authenticate, (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      username: req.user.username,
      email: req.user.email,
      userType: req.user.userType,
      role: req.user.role,
      plan: req.user.plan,
      isActive: req.user.isActive,
      isEmailVerified: req.user.isEmailVerified
    }
  });
});

// API welcome
app.get("/", (req, res) => {
  res.json({
    project: "LabSphere",
    assistant: "Exal",
    message: "Welcome to LabSphere API",
    status: "running"
  });
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    backend: "Express",
    database: mongoose.connection.readyState === 1
      ? "Connected"
      : "Disconnected"
  });
});

// Database and server startup
const PORT = process.env.PORT || 5000;

if (!process.env.MONGODB_URI) {
  console.error("MONGODB_URI is missing from backend .env");
  process.exit(1);
}

mongoose.connect(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 15000
})
.then(() => {
  console.log("MongoDB connected successfully!");

  app.listen(PORT, () => {
    console.log(`LabSphere API running at http://localhost:${PORT}`);
  });
})
.catch((error) => {
  console.error("\n========== MONGODB DIAGNOSTICS ==========");
  console.error("Error name:", error.name);
  console.error("Error message:", error.message);
  console.error("Topology type:", error.reason?.type || "Unknown");

  if (error.reason?.servers) {
    for (const [address, server] of error.reason.servers) {
      console.error("\nServer:", address);
      console.error("Server type:", server.type);
      console.error("Server error:", server.error?.message || "None");
      console.error("Server error code:", server.error?.code || "N/A");
    }
  }

  console.error("=========================================");
  process.exit(1);
});
