const pool = require("../config/db");

async function getDashboardMetrics(req, res, next) {
  try {
    const [[metrics]] = await pool.query(
      `SELECT
          (SELECT COUNT(*) FROM truck_details) AS totalTrucks,
          (SELECT COUNT(*) FROM truck_details WHERE status = 'In Use') AS activeTrucks,
          (
            SELECT COALESCE(SUM(amount), 0)
            FROM trips
            WHERE YEAR(trip_date) = YEAR(CURRENT_DATE())
              AND MONTH(trip_date) = MONTH(CURRENT_DATE())
          ) AS monthlyRevenue,
          (SELECT COALESCE(SUM(price), 0) FROM fuel_details) AS fuelExpenses,
          (
            (SELECT COALESCE(SUM(amount), 0) FROM trips) -
            (SELECT COALESCE(SUM(price), 0) FROM fuel_details) -
            (SELECT COALESCE(SUM(salary), 0) FROM driver_details)
          ) AS profit`
    );

    return res.json({
      totalTrucks: Number(metrics.totalTrucks || 0),
      activeTrucks: Number(metrics.activeTrucks || 0),
      monthlyRevenue: Number(metrics.monthlyRevenue || 0),
      fuelExpenses: Number(metrics.fuelExpenses || 0),
      profit: Number(metrics.profit || 0),
    });
  } catch (err) {
    return next(err);
  }
}

async function getDashboardAnalytics(req, res, next) {
  try {
    const [monthlyRevenue] = await pool.query(
      `SELECT DATE_FORMAT(trip_date, '%Y-%m') AS month,
              COALESCE(SUM(amount), 0) AS revenue
       FROM trips
       WHERE trip_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 11 MONTH)
       GROUP BY DATE_FORMAT(trip_date, '%Y-%m')
       ORDER BY month ASC`
    );

    const [monthlyFuelCost] = await pool.query(
      `SELECT DATE_FORMAT(fuel_date, '%Y-%m') AS month,
              COALESCE(SUM(price), 0) AS fuelCost
       FROM fuel_details
       WHERE fuel_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 11 MONTH)
       GROUP BY DATE_FORMAT(fuel_date, '%Y-%m')
       ORDER BY month ASC`
    );

    const [tripStatusBreakdown] = await pool.query(
      `SELECT status, COUNT(*) AS count
       FROM trips
       GROUP BY status
       ORDER BY count DESC`
    );

    const [topDriversByRevenue] = await pool.query(
      `SELECT d.driver_id,
              d.name AS driver_name,
              COALESCE(SUM(tr.amount), 0) AS revenue
       FROM driver_details d
       LEFT JOIN trips tr ON d.driver_id = tr.driver_id
       GROUP BY d.driver_id, d.name
       ORDER BY revenue DESC
       LIMIT 5`
    );

    return res.json({
      monthlyRevenue: monthlyRevenue.map((row) => ({
        month: row.month,
        revenue: Number(row.revenue || 0),
      })),
      monthlyFuelCost: monthlyFuelCost.map((row) => ({
        month: row.month,
        fuelCost: Number(row.fuelCost || 0),
      })),
      tripStatusBreakdown: tripStatusBreakdown.map((row) => ({
        status: row.status,
        count: Number(row.count || 0),
      })),
      topDriversByRevenue: topDriversByRevenue.map((row) => ({
        driver_id: row.driver_id,
        driver_name: row.driver_name,
        revenue: Number(row.revenue || 0),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboardMetrics,
  getDashboardAnalytics,
};
