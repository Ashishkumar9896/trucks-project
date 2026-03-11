const express = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { getDashboardMetrics, getDashboardAnalytics } = require("../controllers/dashboardController");

const router = express.Router();

router.get(
  "/dashboard/metrics",
  authorizeRoles("admin", "manager"),
  asyncHandler(getDashboardMetrics)
);

router.get(
  "/dashboard/analytics",
  authorizeRoles("admin", "manager"),
  asyncHandler(getDashboardAnalytics)
);

module.exports = router;
