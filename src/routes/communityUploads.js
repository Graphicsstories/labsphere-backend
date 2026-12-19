
const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const { authenticate, allowRoles } = require("../middleware/auth");
const Project = require("../models/Project");
const Upload = require("../models/Upload");

const router = express.Router();

const uploadDirectory = path.join(__dirname, "../../uploads/private-community");

fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp"
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDirectory),
  filename: (req, file, cb) => {
    const extension = allowedTypes[file.mimetype];
    cb(null, `${crypto.randomUUID()}${extension}`);
  }
});

const uploader = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!allowedTypes[file.mimetype]) {
      return cb(new Error("Only JPEG, PNG and WebP images are allowed."));
    }
    cb(null, true);
  }
});

function isAdmin(req) {
  return ["admin", "superadmin"].includes(req.user.role);
}

// Learner submits an experiment image.
router.post(
  "/projects/:projectId",
  authenticate,
  (req, res, next) => {
    uploader.single("image")(req, res, (error) => {
      if (error) return res.status(400).json({ message: error.message });
      next();
    });
  },
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.projectId)) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: "Invalid practical ID." });
      }

      if (!req.file) {
        return res.status(400).json({ message: "Please select an image." });
      }

      const project = await Project.findOne({
        _id: req.params.projectId,
        isPublished: true
      });

      if (!project) {
        fs.unlinkSync(req.file.path);
        return res.status(404).json({ message: "Published practical not found." });
      }

      const upload = await Upload.create({
        user: req.user._id,
        originalName: path.basename(req.file.originalname),
        fileName: req.file.filename,
        fileUrl: "",
        storageProvider: "local",
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        category: "experiment",
        description: String(req.body.description || "").slice(0, 1000),
        caption: String(req.body.caption || "").slice(0, 500),
        relatedResource: {
          resourceType: "projects",
          resourceId: project._id
        },
        isPublic: false,
        moderationStatus: "pending"
      });

      upload.fileUrl = `/api/community-uploads/file/${upload._id}`;
      await upload.save();

      res.status(201).json({
        success: true,
        message: "Image submitted for admin review.",
        upload
      });
    } catch (error) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      console.error("Community upload error:", error.message);
      res.status(500).json({ message: "Unable to submit image." });
    }
  }
);

// Public gallery: approved images only.
router.get("/projects/:projectId", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.projectId)) {
      return res.status(400).json({ message: "Invalid practical ID." });
    }

    const images = await Upload.find({
      "relatedResource.resourceType": "projects",
      "relatedResource.resourceId": req.params.projectId,
      category: "experiment",
      isPublic: true,
      moderationStatus: "approved"
    })
      .select("user originalName fileUrl mimeType caption createdAt")
      .populate("user", "name username")
      .sort({ moderatedAt: -1, createdAt: -1 });

    res.json({ success: true, images });
  } catch (error) {
    res.status(500).json({ message: "Unable to load community images." });
  }
});

// Public image file: approval is required.
router.get("/file/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.sendStatus(404);
    }

    const upload = await Upload.findOne({
      _id: req.params.id,
      isPublic: true,
      moderationStatus: "approved"
    });

    if (!upload) return res.sendStatus(404);

    const filePath = path.join(uploadDirectory, path.basename(upload.fileName));

    if (!fs.existsSync(filePath)) return res.sendStatus(404);

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", upload.mimeType || "application/octet-stream");
    res.sendFile(filePath);
  } catch (error) {
    res.sendStatus(500);
  }
});

// Admin: list pending submissions.
router.get(
  "/admin/pending",
  authenticate,
  allowRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      const submissions = await Upload.find({
        category: "experiment",
        moderationStatus: "pending"
      })
        .populate("user", "name username")
        .populate("relatedResource.resourceId", "title")
        .sort({ createdAt: 1 });

      res.json({ success: true, submissions });
    } catch (error) {
      res.status(500).json({ message: "Unable to load pending submissions." });
    }
  }
);

// Admin: preview pending or approved submissions.
router.get(
  "/admin/file/:id",
  authenticate,
  allowRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.sendStatus(404);
      }

      const upload = await Upload.findById(req.params.id);
      if (!upload) return res.sendStatus(404);

      const filePath = path.join(uploadDirectory, path.basename(upload.fileName));
      if (!fs.existsSync(filePath)) return res.sendStatus(404);

      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Type", upload.mimeType || "application/octet-stream");
      res.sendFile(filePath);
    } catch (error) {
      res.sendStatus(500);
    }
  }
);

// Admin: approve or reject a submission.
router.patch(
  "/admin/:id/moderate",
  authenticate,
  allowRoles("admin", "superadmin"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid submission ID." });
      }

      const { decision, moderationNote } = req.body;

      if (!["approved", "rejected"].includes(decision)) {
        return res.status(400).json({
          message: "Decision must be approved or rejected."
        });
      }

      const upload = await Upload.findOne({
        _id: req.params.id,
        category: "experiment"
      });

      if (!upload) {
        return res.status(404).json({ message: "Submission not found." });
      }

      if (upload.moderationStatus !== "pending") {
        return res.status(409).json({ message: "This submission has already been reviewed." });
      }

      upload.moderationStatus = decision;
      upload.isPublic = decision === "approved";
      upload.moderatedBy = req.user._id;
      upload.moderatedAt = new Date();
      upload.moderationNote = String(moderationNote || "").slice(0, 1000);

      await upload.save();

      res.json({
        success: true,
        message: decision === "approved"
          ? "Image approved and made public."
          : "Image rejected.",
        upload
      });
    } catch (error) {
      console.error("Moderation error:", error.message);
      res.status(500).json({ message: "Unable to moderate submission." });
    }
  }
);

module.exports = router;