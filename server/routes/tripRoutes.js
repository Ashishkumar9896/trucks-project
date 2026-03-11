const express = require("express");
const {
  getStats,
  getRevenueChartData,
  listCustomers,
  getCustomer,
  addCustomer,
  editCustomer,
  removeCustomer,
  listTrips,
  addTrip,
  editTrip,
  removeTrip,
  listFuel,
  addFuel,
  removeFuel,
} = require("../controllers/tripController");
const asyncHandler = require("../middleware/asyncHandler");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const {
  validateTrip,
  validateFuel,
  handleValidationErrors,
} = require("../middleware/validation");

const router = express.Router();

router.get("/dashboard/stats", authorizeRoles("admin", "manager"), asyncHandler(getStats));
router.get("/dashboard/revenue-chart", authorizeRoles("admin", "manager"), asyncHandler(getRevenueChartData));

router.get("/customers", authorizeRoles("admin", "manager"), asyncHandler(listCustomers));
router.get("/customers/:id", authorizeRoles("admin", "manager"), asyncHandler(getCustomer));
router.post("/customers", authorizeRoles("admin", "manager"), asyncHandler(addCustomer));
router.put("/customers/:id", authorizeRoles("admin", "manager"), asyncHandler(editCustomer));
router.delete("/customers/:id", authorizeRoles("admin", "manager"), asyncHandler(removeCustomer));

router.get("/trips", authorizeRoles("admin", "manager", "driver"), asyncHandler(listTrips));
router.post(
  "/trips",
  authorizeRoles("admin", "manager"),
  validateTrip,
  handleValidationErrors,
  asyncHandler(addTrip)
);
router.put("/trips/:id", authorizeRoles("admin", "manager"), asyncHandler(editTrip));
router.delete("/trips/:id", authorizeRoles("admin", "manager"), asyncHandler(removeTrip));

router.get("/fuel", authorizeRoles("admin", "manager", "driver"), asyncHandler(listFuel));
router.post(
  "/fuel",
  authorizeRoles("admin", "manager"),
  validateFuel,
  handleValidationErrors,
  asyncHandler(addFuel)
);
router.delete("/fuel/:id", authorizeRoles("admin", "manager"), asyncHandler(removeFuel));

module.exports = router;
