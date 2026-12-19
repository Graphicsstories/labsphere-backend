
const express = require("express");
const router = express.Router();

const User = require("../models/User");
const ActivityLog = require("../models/ActivityLog");

const {
  authenticate,
  allowRoles
} = require("../middleware/auth");

// All admin routes require authentication and admin privileges.
router.use(authenticate, allowRoles("admin", "superadmin"));

// 1. Dashboard statistics
router.get("/dashboard", async (req, res) => {
  try {
    const [
      totalUsers,
      activeUsers,
      adminUsers,
      premiumUsers,
      recentActivities
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ role: { $in: ["admin", "superadmin"] } }),
      User.countDocuments({ plan: "premium" }),
      ActivityLog.find()
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("user", "name email")
        .lean()
    ]);

    res.json({
      dashboard: {
        totalUsers,
        activeUsers,
        adminUsers,
        premiumUsers,
        recentActivities
      }
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to load admin dashboard."
    });
  }
});

// 2. List users
router.get("/users", async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

    const [users, totalUsers] = await Promise.all([
      User.find()
        .select("name username email userType role plan isActive isEmailVerified lastLoginAt createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments()
    ]);

    res.json({
      users,
      pagination: {
        page,
        limit,
        totalUsers,
        totalPages: Math.ceil(totalUsers / limit)
      }
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to load users."
    });
  }
});

// 3. Activate or deactivate a user
router.patch("/users/:id/status", async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        message: "isActive must be true or false."
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    if (user._id.equals(req.user._id)) {
      return res.status(400).json({
        message: "You cannot disable your own account."
      });
    }

    user.isActive = isActive;
    await user.save();

    await ActivityLog.create({
      user: req.user._id,
      action: isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      description: `Account status changed for ${user.email}`,
      resourceType: "user",
      resourceId: user._id
    });

    res.json({
      message: "User status updated.",
      user: {
        id: user._id,
        email: user.email,
        isActive: user.isActive
      }
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to update user status."
    });
  }
});

// 4. Change a user's role
router.patch("/users/:id/role", async (req, res) => {
  try {
    const { role } = req.body;
    const allowedRoles = ["user", "admin", "superadmin"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        message: "Invalid role."
      });
    }

    if (req.user.role !== "superadmin") {
      return res.status(403).json({
        message: "Only a superadmin can change user roles."
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    if (user._id.equals(req.user._id)) {
      return res.status(400).json({
        message: "You cannot change your own role."
      });
    }

    user.role = role;
    await user.save();

    await ActivityLog.create({
      user: req.user._id,
      action: "USER_ROLE_CHANGED",
      description: `Role changed for ${user.email}`,
      resourceType: "user",
      resourceId: user._id
    });

    res.json({
      message: "User role updated.",
      user: {
        id: user._id,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to update user role."
    });
  }
});

module.exports = router;
