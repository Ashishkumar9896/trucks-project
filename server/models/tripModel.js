const pool = require("../config/db");

async function recalculateCustomerBalance(customerId) {
  if (!customerId) return;
  await pool.query(
    `UPDATE customers c
     LEFT JOIN (
       SELECT customer_id, COALESCE(SUM(amount), 0) AS trip_total
       FROM trips
       WHERE customer_id = ?
       GROUP BY customer_id
     ) t ON c.customer_id = t.customer_id
     SET c.balance = GREATEST(COALESCE(t.trip_total, 0) - COALESCE(c.amount_paid, 0), 0)
     WHERE c.customer_id = ?`,
    [customerId, customerId]
  );
}

async function getDashboardStats() {
  const [[customers]] = await pool.query("SELECT COUNT(*) AS count FROM customers");
  const [[revenue]] = await pool.query("SELECT COALESCE(SUM(amount_paid), 0) AS total FROM customers");
  const [[balance]] = await pool.query("SELECT COALESCE(SUM(balance), 0) AS total FROM customers");
  const [[trucks]] = await pool.query("SELECT COUNT(*) AS count FROM truck_details");
  const [truckStatus] = await pool.query("SELECT status, COUNT(*) AS count FROM truck_details GROUP BY status");
  const [[trips]] = await pool.query("SELECT COUNT(*) AS count FROM trips");
  const [[drivers]] = await pool.query("SELECT COUNT(*) AS count FROM driver_details");
  const [[fuel]] = await pool.query("SELECT COALESCE(SUM(price), 0) AS total FROM fuel_details");

  return { customers, revenue, balance, trucks, truckStatus, trips, drivers, fuel };
}

async function getRevenueChart() {
  const [rows] = await pool.query("SELECT name, amount_paid FROM customers ORDER BY amount_paid DESC LIMIT 10");
  return rows;
}

async function getCustomers() {
  const [rows] = await pool.query("SELECT * FROM customers ORDER BY created_at DESC");
  return rows;
}

async function getCustomerById(id) {
  const [rows] = await pool.query("SELECT * FROM customers WHERE customer_id = ?", [id]);
  return rows;
}

async function createCustomer(name, phoneNo, address, amountPaid, balance) {
  const [result] = await pool.query(
    "INSERT INTO customers (name, phone_no, address, amount_paid, balance) VALUES (?, ?, ?, ?, ?)",
    [name, phoneNo, address, amountPaid, balance]
  );
  return result;
}

async function updateCustomer(id, name, phoneNo, address, amountPaid, balance) {
  const [result] = await pool.query(
    "UPDATE customers SET name=?, phone_no=?, address=?, amount_paid=?, balance=? WHERE customer_id=?",
    [name, phoneNo, address, amountPaid, balance, id]
  );
  return result;
}

async function deleteCustomer(id) {
  const [result] = await pool.query("DELETE FROM customers WHERE customer_id = ?", [id]);
  return result;
}

function buildTripFilterClause(filters) {
  let whereClause = " WHERE 1=1";
  const values = [];

  if (filters.driver) {
    whereClause += " AND d.name LIKE ?";
    values.push(`%${filters.driver}%`);
  }

  if (filters.truck) {
    whereClause += " AND t.truck_no = ?";
    values.push(filters.truck);
  }

  if (filters.date) {
    whereClause += " AND DATE(tr.trip_date) = ?";
    values.push(filters.date);
  }

  if (filters.status) {
    whereClause += " AND tr.status = ?";
    values.push(filters.status);
  }

  return { whereClause, values };
}

async function getTrips(filters, limit, offset) {
  const { whereClause, values } = buildTripFilterClause(filters);
  const [rows] = await pool.query(
    `SELECT tr.*,
            t.truck_no,
            d.name AS driver_name,
            c.name AS customer_name
     FROM trips tr
     LEFT JOIN truck_details t ON tr.truck_id = t.truck_id
     LEFT JOIN driver_details d ON tr.driver_id = d.driver_id
     LEFT JOIN customers c ON tr.customer_id = c.customer_id
     ${whereClause}
     ORDER BY tr.trip_date DESC
     LIMIT ? OFFSET ?`,
    [...values, limit, offset]
  );
  return rows;
}

async function getTripsCount(filters) {
  const { whereClause, values } = buildTripFilterClause(filters);
  const [[result]] = await pool.query(
    `SELECT COUNT(*) AS totalTrips
     FROM trips tr
     LEFT JOIN truck_details t ON tr.truck_id = t.truck_id
     LEFT JOIN driver_details d ON tr.driver_id = d.driver_id
     ${whereClause}`,
    values
  );
  return result.totalTrips;
}

async function createTrip(fromCity, toCity, truckId, driverId, customerId, amount, status, tripDate) {
  const [result] = await pool.query(
    "INSERT INTO trips (from_city, to_city, truck_id, driver_id, customer_id, amount, status, trip_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [fromCity, toCity, truckId, driverId, customerId, amount, status, tripDate]
  );
  return result;
}

async function getTripCustomerById(tripId) {
  const [rows] = await pool.query("SELECT customer_id FROM trips WHERE trip_id = ?", [tripId]);
  return rows;
}

async function updateTrip(id, fromCity, toCity, truckId, driverId, customerId, amount, status, tripDate) {
  const [result] = await pool.query(
    "UPDATE trips SET from_city=?, to_city=?, truck_id=?, driver_id=?, customer_id=?, amount=?, status=?, trip_date=? WHERE trip_id=?",
    [fromCity, toCity, truckId, driverId, customerId, amount, status, tripDate, id]
  );
  return result;
}

async function deleteTrip(id) {
  const [result] = await pool.query("DELETE FROM trips WHERE trip_id = ?", [id]);
  return result;
}

async function getFuelRecords() {
  const [rows] = await pool.query(
    `SELECT f.*,
            t.truck_no,
            d.name AS driver_name
     FROM fuel_details f
     LEFT JOIN truck_details t ON f.truck_id = t.truck_id
     LEFT JOIN driver_details d ON f.driver_id = d.driver_id
     ORDER BY f.fuel_date DESC`
  );
  return rows;
}

async function createFuelRecord(truckId, driverId, liters, price, fuelDate) {
  const [result] = await pool.query(
    "INSERT INTO fuel_details (truck_id, driver_id, liters, price, fuel_date) VALUES (?, ?, ?, ?, ?)",
    [truckId, driverId, liters, price, fuelDate]
  );
  return result;
}

async function deleteFuelRecord(id) {
  const [result] = await pool.query("DELETE FROM fuel_details WHERE fuel_id = ?", [id]);
  return result;
}

module.exports = {
  recalculateCustomerBalance,
  getDashboardStats,
  getRevenueChart,
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getTrips,
  getTripsCount,
  createTrip,
  getTripCustomerById,
  updateTrip,
  deleteTrip,
  getFuelRecords,
  createFuelRecord,
  deleteFuelRecord,
};
