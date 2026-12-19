
const express = require("express");
const mongoose = require("mongoose");
const { authenticate, allowRoles } = require("../middleware/auth");

const Project = require("../models/Project");
const Instrument = require("../models/Instrument");
const Article = require("../models/Article");
const Course = require("../models/Course");
const Upload = require("../models/Upload");

const router = express.Router();

const resources = {
  projects: Project,
  instruments: Instrument,
  articles: Article,
  courses: Course
};

const allowedResources = Object.keys(resources);

function getModel(resource) {
  return resources[resource];
}

function parsePagination(req) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));

  return {
    page,
    limit,
    skip: (page - 1) * limit
  };
}

function buildContentFilter(req, includeDrafts = false) {
  const filter = {};

  if (!includeDrafts) {
    filter.isPublished = true;
  } else if (req.query.published === "true") {
    filter.isPublished = true;
  } else if (req.query.published === "false") {
    filter.isPublished = false;
  }

  if (req.query.category) {
    filter.category = String(req.query.category).slice(0, 100);
  }

  if (
    req.query.difficulty &&
    ["beginner", "intermediate", "advanced"].includes(req.query.difficulty)
  ) {
    filter.difficulty = req.query.difficulty;
  }

  if (req.query.q) {
    filter.$text = {
      $search: String(req.query.q).slice(0, 150)
    };
  }

  return filter;
}

// PUBLIC: LIST PUBLISHED SCIENTIFIC CONTENT
router.get("/:resource", async (req, res, next) => {
  const Model = getModel(req.params.resource);

  if (!Model) return next();

  try {
    const { page, limit, skip } = parsePagination(req);
    const filter = buildContentFilter(req);

    const [items, total] = await Promise.all([
      Model.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Model.countDocuments(filter)
    ]);

    res.json({
      success: true,
      resource: req.params.resource,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      items
    });
  } catch (error) {
    console.error("Public content listing error:", error.message);
    res.status(500).json({ message: "Unable to retrieve scientific content." });
  }
});

// PUBLIC: GET ONE PUBLISHED RECORD
router.get("/:resource/:id", async (req, res, next) => {
  const Model = getModel(req.params.resource);

  if (!Model) return next();

  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid record ID." });
    }

    let query = Model.findOne({
      _id: req.params.id,
      isPublished: true
    });

    if (req.params.resource === "projects") {
      query = query
        .populate({
          path: "relatedInstruments",
          match: { isPublished: true },
          select: "name description principle workingMechanism applications components category imageUrl videoUrl"
        })
        .populate({
          path: "relatedArticles",
          match: { isPublished: true },
          select: "title abstract authors journal publicationDate doi url source category keywords"
        });
    }
    if (req.params.resource === "instruments") {
      query = query
        .populate({
          path: "relatedProjects",
          match: { isPublished: true },
          select: "title description aim category difficulty"
        })
        .populate({
          path: "relatedArticles",
          match: { isPublished: true },
          select: "title abstract authors journal publicationDate doi url source category keywords"
        });
    }
    if (req.params.resource === "articles") {
      query = query.populate({
        path: "relatedInstruments",
        match: { isPublished: true },
        select: "name description category imageUrl videoUrl"
      });
    }
    const item = await query.lean();

    if (!item) {
      return res.status(404).json({ message: "Record not found." });
    }

    res.json({ success: true, item });
  } catch (error) {
    console.error("Public record retrieval error:", error.message);
    res.status(500).json({ message: "Unable to retrieve record." });
  }
});
// ALL ROUTES BELOW THIS POINT REQUIRE LOGIN
router.use(authenticate);

// USER: DATABASE OVERVIEW
router.get("/overview", async (req, res) => {
  try {
    const counts = {};

    for (const resource of allowedResources) {
      counts[resource] = await getModel(resource).countDocuments({
        isPublished: true
      });
    }

    counts.uploads = await Upload.countDocuments({ user: req.user._id });

    res.json({
      success: true,
      database: "LabSphere",
      collections: counts
    });
  } catch (error) {
    console.error("Database overview error:", error.message);
    res.status(500).json({ message: "Unable to retrieve database overview." });
  }
});

// USER: LIST OWN UPLOADS
router.get("/my/uploads", async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req);

    const [items, total] = await Promise.all([
      Upload.find({ user: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Upload.countDocuments({ user: req.user._id })
    ]);

    res.json({
      success: true,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      items
    });
  } catch (error) {
    console.error("Upload listing error:", error.message);
    res.status(500).json({ message: "Unable to retrieve uploads." });
  }
});

// ADMIN: LIST ALL CONTENT, INCLUDING DRAFTS
router.get("/admin/:resource", allowRoles("admin", "superadmin"), async (req, res) => {
  try {
    const Model = getModel(req.params.resource);

    if (!Model) {
      return res.status(404).json({ message: "Resource not found." });
    }

    const { page, limit, skip } = parsePagination(req);
    const filter = buildContentFilter(req, true);

    const [items, total, publishedCount, draftCount] = await Promise.all([
      Model.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Model.countDocuments(filter),
      Model.countDocuments({ ...filter, isPublished: true }),
      Model.countDocuments({ ...filter, isPublished: false })
    ]);

    res.json({
      success: true,
      resource: req.params.resource,
      summary: {
        total: publishedCount + draftCount,
        published: publishedCount,
        drafts: draftCount
      },
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      },
      items
    });
  } catch (error) {
    console.error("Admin content listing error:", error.message);
    res.status(500).json({ message: "Unable to retrieve admin content." });
  }
});

// ADMIN: CREATE SCIENTIFIC CONTENT

// ADMIN: CREATE SCIENTIFIC CONTENT
router.post("/:resource", allowRoles("admin", "superadmin"), async (req, res) => {
  try {
    const Model = getModel(req.params.resource);

    if (!Model) {
      return res.status(404).json({ message: "Resource not found." });
    }

    const data = { ...req.body };

    delete data._id;
    delete data.createdBy;
    delete data.updatedAt;
    delete data.createdAt;

    if (Model === Project) {
      data.createdBy = req.user._id;
    }

    const item = await Model.create(data);

    res.status(201).json({
      success: true,
      message: "Record created successfully.",
      item
    });
  } catch (error) {
    console.error("Content creation error:", error.message);
    res.status(400).json({
      message: "Unable to create record.",
      error: error.code === 11000
        ? "A record with this unique value already exists."
        : error.message
    });
  }
});

// ADMIN: UPDATE SCIENTIFIC CONTENT
router.put("/:resource/:id", allowRoles("admin", "superadmin"), async (req, res) => {
  try {
    const Model = getModel(req.params.resource);

    if (!Model) {
      return res.status(404).json({ message: "Resource not found." });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid record ID." });
    }

    const data = { ...req.body };

    delete data._id;
    delete data.createdBy;
    delete data.createdAt;
    delete data.updatedAt;

    const item = await Model.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      { new: true, runValidators: true }
    );

    if (!item) {
      return res.status(404).json({ message: "Record not found." });
    }

    res.json({
      success: true,
      message: "Record updated successfully.",
      item
    });
  } catch (error) {
    console.error("Content update error:", error.message);
    res.status(400).json({
      message: "Unable to update record.",
      error: error.message
    });
  }
});

// ADMIN: DELETE SCIENTIFIC CONTENT
router.delete("/:resource/:id", allowRoles("admin", "superadmin"), async (req, res) => {
  try {
    const Model = getModel(req.params.resource);

    if (!Model) {
      return res.status(404).json({ message: "Resource not found." });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid record ID." });
    }

    const item = await Model.findByIdAndDelete(req.params.id);

    if (!item) {
      return res.status(404).json({ message: "Record not found." });
    }

    res.json({
      success: true,
      message: "Record deleted successfully."
    });
  } catch (error) {
    console.error("Content deletion error:", error.message);
    res.status(500).json({ message: "Unable to delete record." });
  }
});

// USER: SAVE UPLOAD METADATA
router.post("/my/uploads", async (req, res) => {
  try {
    const {
      originalName,
      fileName,
      fileUrl,
      storageProvider,
      mimeType,
      fileSize,
      category,
      description
    } = req.body;

    if (
      !originalName ||
      !fileName ||
      !fileUrl ||
      !Number.isFinite(fileSize) ||
      fileSize < 0
    ) {
      return res.status(400).json({
        message: "Valid file information is required."
      });
    }

    const upload = await Upload.create({
      user: req.user._id,
      originalName,
      fileName,
      fileUrl,
      storageProvider,
      mimeType,
      fileSize,
      category,
      description
    });

    res.status(201).json({
      success: true,
      message: "Upload metadata saved.",
      upload
    });
  } catch (error) {
    console.error("Upload metadata error:", error.message);
    res.status(400).json({
      message: "Unable to save upload metadata.",
      error: error.message
    });
  }
});

// USER: DELETE OWN UPLOAD METADATA
router.delete("/my/uploads/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid upload ID." });
    }

    const upload = await Upload.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id
    });

    if (!upload) {
      return res.status(404).json({ message: "Upload not found." });
    }

    res.json({
      success: true,
      message: "Upload metadata deleted."
    });
  } catch (error) {
    console.error("Upload deletion error:", error.message);
    res.status(500).json({ message: "Unable to delete upload." });
  }
});

module.exports = router;
