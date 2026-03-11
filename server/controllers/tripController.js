const {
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
} = require("../models/tripModel");
const { getIO } = require("../socket");

async function getStats(req, res, next) {
  try {
    const { customers, revenue, balance, trucks, truckStatus, trips, drivers, fuel } = await getDashboardStats();

    const billedTotal = Number(revenue.total) + Number(balance.total);
    const collectionRate = billedTotal > 0 ? (Number(revenue.total) / billedTotal) * 100 : 0;

    const statusMap = {};
    truckStatus.forEach((row) => {
      statusMap[row.status] = row.count;
    });

    return res.json({
      customers: customers.count,
      revenue: revenue.total,
      balanceAmount: balance.total,
      trucks: trucks.count,
      trucksAvailable: statusMap.Available || 0,
      trucksInUse: statusMap["In Use"] || 0,
      trucksMaintenance: statusMap.Maintenance || 0,
      trips: trips.count,
      drivers: drivers.count,
      fuelCost: fuel.total,
      collectionRate: Number(collectionRate.toFixed(2)),
    });
  } catch (err) {
    return next(err);
  }
}

async function getRevenueChartData(req, res, next) {
  try {
    const rows = await getRevenueChart();
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
}

async function listCustomers(req, res, next) {
  try {
    const rows = await getCustomers();
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
}

async function getCustomer(req, res, next) {
  try {
    const rows = await getCustomerById(req.params.id);
    if (rows.length === 0) {
      return res.status(404).json({ error: "Customer not found" });
    }
    return res.json(rows[0]);
  } catch (err) {
    return next(err);
  }
}

async function addCustomer(req, res, next) {
  try {
    const { name, phone_no, address, amount_paid = 0, balance = 0 } = req.body;
    if (!name) {
      return res.status(400).json({ error: "Name is required" });
    }

    const result = await createCustomer(name, phone_no || null, address || null, amount_paid, balance);
    return res.status(201).json({ customer_id: result.insertId, message: "Customer created" });
  } catch (err) {
    return next(err);
  }
}

async function editCustomer(req, res, next) {
  try {
    const { name, phone_no, address, amount_paid, balance } = req.body;
    const result = await updateCustomer(
      req.params.id,
      name,
      phone_no || null,
      address || null,
      amount_paid,
      balance
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Customer not found" });
    }

    await recalculateCustomerBalance(req.params.id);
    return res.json({ message: "Customer updated" });
  } catch (err) {
    return next(err);
  }
}

async function removeCustomer(req, res, next) {
  try {
    const result = await deleteCustomer(req.params.id);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Customer not found" });
    }
    return res.json({ message: "Customer deleted" });
  } catch (err) {
    return next(err);
  }
}

async function listTrips(req, res, next) {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 10, 1);
    const offset = (page - 1) * limit;

    const filters = {
      driver: req.query.driver ? String(req.query.driver).trim() : "",
      truck: req.query.truck ? String(req.query.truck).trim() : "",
      date: req.query.date ? String(req.query.date).trim() : "",
      status: req.query.status ? String(req.query.status).trim() : "",
    };

    const totalTrips = await getTripsCount(filters);
    const rows = await getTrips(filters, limit, offset);

    return res.json({
      page,
      limit,
      totalTrips,
      data: rows,
    });
  } catch (err) {
    return next(err);
  }
}

async function addTrip(req, res, next) {
  try {
    const {
      from_city,
      to_city,
      truck_id,
      driver_id,
      customer_id,
      amount = 0,
      status = "pending",
      trip_date,
    } = req.body;

    if (!from_city || !to_city || !trip_date) {
      return res.status(400).json({ error: "from_city, to_city and trip_date are required" });
    }

    const result = await createTrip(
      from_city,
      to_city,
      truck_id || null,
      driver_id || null,
      customer_id || null,
      amount,
      status,
      trip_date
    );

    await recalculateCustomerBalance(customer_id);

    const io = getIO();
    if (io) {
      io.emit("new_trip", {
        trip_id: result.insertId,
        from_city,
        to_city,
        truck_id: truck_id || null,
        driver_id: driver_id || null,
        customer_id: customer_id || null,
        amount,
        status,
        trip_date,
      });
    }

    return res.status(201).json({ trip_id: result.insertId, message: "Trip created" });
  } catch (err) {
    return next(err);
  }
}

async function editTrip(req, res, next) {
  try {
    const { from_city, to_city, truck_id, driver_id, customer_id, amount, status, trip_date } = req.body;

    const existingRows = await getTripCustomerById(req.params.id);
    if (existingRows.length === 0) {
      return res.status(404).json({ error: "Trip not found" });
    }

    const previousCustomerId = existingRows[0].customer_id;

    const result = await updateTrip(
      req.params.id,
      from_city,
      to_city,
      truck_id || null,
      driver_id || null,
      customer_id || null,
      amount,
      status,
      trip_date
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Trip not found" });
    }

    await recalculateCustomerBalance(previousCustomerId);
    if (String(previousCustomerId || "") !== String(customer_id || "")) {
      await recalculateCustomerBalance(customer_id);
    }

    return res.json({ message: "Trip updated" });
  } catch (err) {
    return next(err);
  }
}

async function removeTrip(req, res, next) {
  try {
    const existingRows = await getTripCustomerById(req.params.id);
    if (existingRows.length === 0) {
      return res.status(404).json({ error: "Trip not found" });
    }

    const result = await deleteTrip(req.params.id);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Trip not found" });
    }

    await recalculateCustomerBalance(existingRows[0].customer_id);
    return res.json({ message: "Trip deleted" });
  } catch (err) {
    return next(err);
  }
}

async function listFuel(req, res, next) {
  try {
    const rows = await getFuelRecords();
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
}

async function addFuel(req, res, next) {
  try {
    const { truck_id, driver_id, liters, price, fuel_date } = req.body;
    if (!liters || !price || !fuel_date) {
      return res.status(400).json({ error: "liters, price and fuel_date are required" });
    }

    const result = await createFuelRecord(
      truck_id || null,
      driver_id || null,
      liters,
      price,
      fuel_date
    );

    const io = getIO();
    if (io) {
      io.emit("fuel_update", {
        fuel_id: result.insertId,
        truck_id: truck_id || null,
        driver_id: driver_id || null,
        liters,
        price,
        fuel_date,
      });
    }

    return res.status(201).json({ fuel_id: result.insertId, message: "Fuel record created" });
  } catch (err) {
    return next(err);
  }
}

async function removeFuel(req, res, next) {
  try {
    const result = await deleteFuelRecord(req.params.id);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: "Fuel record not found" });
    }

    return res.json({ message: "Fuel record deleted" });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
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
};
