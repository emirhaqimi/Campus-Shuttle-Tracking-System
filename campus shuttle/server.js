// =======================
// server.js (SECURE SETUP)
// =======================

const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require("bcrypt");
const jwt = require('jsonwebtoken');

const User = require("./models/User");
const Route = require('./models/Route');
const Booking = require('./models/Booking');
const Notification = require("./models/Notification");
const Incident = require('./models/Incident');

const app = express();
const PORT = 3000;

// =======================
// CONFIGURATION
// =======================
const JWT_SECRET = "YOUR_SUPER_SECURE_SECRET_KEY_HERE";
const MONGODB_URI = "mongodb://localhost:27017/mmu_shuttle";

// =======================
// DATABASE CONNECTION
// =======================
mongoose.connect(MONGODB_URI)
    .then(() => console.log("MongoDB Connected Successfully!"))
    .catch(err => console.error("MongoDB Error:", err));

// ==============================
// AUTO-CREATE DEFAULT ADMIN
// ==============================
async function createDefaultAdmin() {
  try {
    const adminExists = await User.findOne({ userId: "ADMIN01" });

    if (adminExists) {
      console.log("ℹ️ Default admin already exists, skipping creation");
      return;
    }

    const hash = await bcrypt.hash("admin123", 10);

    await User.create({
      userId: "ADMIN01",
      fullName: "Nur Intan",
      passwordHash: hash,
      role: "Admin"
    });

    console.log("✅ Default Admin Created: ADMIN01 / admin123");

  } catch (err) {
    console.error("❌ Admin Creation Error:", err.message);
  }
}

mongoose.connection.once("open", createDefaultAdmin);

// =======================
// MIDDLEWARE
// =======================
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ==============================
// AUTH: USER REGISTRATION
// ==============================
app.post("/api/register", async (req, res) => {
    const { name, userId, password } = req.body;

    if (!name || !userId || !password) {
        return res.status(400).json({ success: false, message: "Missing fields" });
    }

    try {
        const exists = await User.findOne({ userId });
        if (exists) {
            return res.status(400).json({ success: false, message: "User ID already exists" });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const newUser = new User({
            userId,
            fullName: name,
            passwordHash,
            role: "Student"
        });

        await newUser.save();
        res.json({ success: true, message: "Student registered successfully" });

    } catch (error) {
        console.error("Register Error:", error);
        res.status(500).json({ success: false, message: "Server error" });
    }
});

// ==============================
// AUTH: LOGIN
// ==============================
app.post("/api/login", async (req, res) => {
    const { userId, password } = req.body;

    try {
        const user = await User.findOne({ userId: { $regex: new RegExp("^" + userId + "$", "i") } });
        if (!user) {
            return res.status(401).json({ success: false, message: "Invalid ID or password" });
        }

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
            return res.status(401).json({ success: false, message: "Invalid ID or password" });
        }

        const token = jwt.sign(
            { id: user._id, userId: user.userId, role: user.role },
            JWT_SECRET,
            { expiresIn: "1h" }
        );

        res.json({
            success: true,
            token,
            role: user.role,
            userId: user.userId
        });

    } catch (error) {
        console.error("Login Error:", error);
        res.status(500).json({ success: false, message: "Server error" });
    }
});

// ==============================
// ROUTES API (MMU Shuttle)
// ==============================
// GET ALL ROUTES (With Seat Availability)
app.get('/api/routes', async (req, res) => {
  try {
    const routes = await Route.find();

    // Calculate available seats for each route dynamically
    const routesWithData = await Promise.all(routes.map(async (r) => {
      // Count how many bookings exist for this route's _id
      const bookedCount = await Booking.countDocuments({ routeId: r._id });
      
      // Use the capacity from the DB, or default to 24
      const maxSeats = r.capacity || 24; 

      return {
        ...r._doc,              // The original route data
        bookedCount: bookedCount,
        availableSeats: maxSeats - bookedCount,
        isFull: bookedCount >= maxSeats
      };
    }));

    res.json(routesWithData);
  } catch (err) {
    console.error("Error fetching routes:", err);
    res.status(500).json({ message: "Failed to load routes" });
  }
});
// ==============================
// USER LIST (SAFE)
// ==============================
app.get("/api/users", async (req, res) => {
    try {
        const users = await User.find({});
        const clean = users.map(u => {
            const { passwordHash, ...rest } = u.toObject();
            return rest;
        });
        res.json(clean);
    } catch (error) {
        res.status(500).json({ message: "Failed to load users" });
    }
});

// ==============================
// PROFILE MANAGEMENT
// ==============================
app.get("/api/student/profile/:userId", async (req, res) => {
    try {
        const user = await User.findOne(
            { userId: req.params.userId, role: "Student" },
            "-passwordHash"
        );
        if (!user) {
            return res.status(404).json({ message: "Student not found" });
        }
        res.json(user);
    } catch (error) {
        res.status(500).json({ message: "Failed to load profile" });
    }
});

app.put("/api/student/profile/:userId", async (req, res) => {
    const { fullName, email, phone, age } = req.body;
    try {
        await User.updateOne(
            { userId: req.params.userId, role: "Student" },
            { fullName, email, phone, age }
        );
        res.json({ success: true, message: "Profile updated successfully" });
    } catch (error) {
        console.error("Update Student Profile Error:", error);
        res.status(500).json({ success: false, message: "Failed to update profile" });
    }
});

app.get("/api/driver/profile/:userId", async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.params.userId });
    if (!user) {
      return res.status(404).json({ message: "Driver not found" });
    }
    res.json({
      userId: user.userId,
      fullName: user.fullName || "",
      email: user.email || "",
      phone: user.phone || "",
      age: user.age || "",
      licenseNumber: user.licenseNumber || ""
    });
  } catch (err) {
    console.error("Get Driver Profile Error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.put("/api/driver/profile/:userId", async (req, res) => {
  const { email, phone, age, licenseNumber } = req.body;
  try {
    await User.updateOne(
      { userId: req.params.userId },
      { email, phone, age, licenseNumber }
    );
    res.json({ success: true, message: "Profile updated successfully" });
  } catch (err) {
    console.error("Update Driver Profile Error:", err);
    res.status(500).json({ success: false, message: "Failed to update profile" });
  }
});

app.get("/api/admin/profile/:userId", async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.params.userId });
    if (!user || user.role !== "Admin") {
      return res.status(404).json({ message: "Admin not found" });
    }
    res.json({
      fullName: user.fullName || "",
      phone: user.phone || "",
      email: user.email || "",
      office: user.office || "",
      emergencyContact: user.emergencyContact || ""
    });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

app.put("/api/admin/profile/:userId", async (req, res) => {
  const { fullName, phone, email, office, emergencyContact } = req.body;
  try {
    await User.updateOne(
      { userId: req.params.userId, role: "Admin" },
      { fullName, phone, email, office, emergencyContact }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
});

// ==============================
// STUDENT
// ==============================
// CREATE BOOKING (Fixed Schema Name)
app.post("/api/bookings", async (req, res) => {
    console.log("📥 Booking Request:", req.body); 

    const { studentId, routeId, time } = req.body;

    try {
        // 1. Find Route (Robust check)
        let route = null;
        if (mongoose.Types.ObjectId.isValid(routeId)) {
            route = await Route.findById(routeId);
        }
        if (!route) {
            route = await Route.findOne({ routeId: routeId });
        }

        if (!route) {
            return res.status(404).json({ success: false, message: "Route not found" });
        }

        // 2. Status Check
        const status = route.currentStatus || "Scheduled";
        if (status !== 'Scheduled' && status !== 'Delayed') {
            return res.status(400).json({ 
                success: false, 
                message: `Bus has already departed (${status})` 
            });
        }

        // 3. Duplicate Check
        // 🛑 FIX: Changed 'userId' to 'studentId' to match your DB Schema
        const existingBooking = await Booking.findOne({
            studentId: studentId, 
            routeId: route._id, 
            status: { $ne: "Cancelled" } 
        });

        if (existingBooking) {
            return res.status(400).json({ 
                success: false, 
                message: "You have already booked this trip!" 
            });
        }

        // 4. Capacity Check
        const currentBookings = await Booking.countDocuments({ routeId: route._id, status: 'Confirmed' });
        const maxCapacity = route.capacity || 24;

        if (currentBookings >= maxCapacity) {
            return res.status(400).json({ 
                success: false, 
                message: "Bus is fully booked!" 
            });
        }

        // 5. Create Booking
        // 🛑 FIX: Changed 'userId' to 'studentId' here too
        const newBooking = new Booking({
            studentId: studentId, // <--- This was the cause of the error
            routeId: route._id,
            studentName: "Student",
            time: route.departureTime || time, 
            status: 'Confirmed'
        });

        await newBooking.save();
        console.log("✅ Booking Saved:", newBooking._id); 

        res.json({ success: true, message: "Booking confirmed!", booking: newBooking });

    } catch (error) {
        console.error("🔥 SERVER ERROR during booking:", error);
        res.status(500).json({ success: false, message: "Server error: " + error.message });
    }
});

app.get('/api/route/status/:routeId', async (req, res) => {
    try {
        const route = await Route.findOne({ routeId: req.params.routeId });
        if (!route) {
            return res.status(404).json({ message: 'Route not found' });
        }
        let eta = 'On schedule';
        if (route.currentStatus === 'Delayed') {
            eta = 'Delayed - Please check updates';
        } else if (route.currentStatus === 'Journey Started') {
            const elapsed = new Date() - route.actualStartTime;
            const estimatedTotal = 45 * 60 * 1000;
            const remaining = Math.max(0, estimatedTotal - elapsed);
            eta = `Arriving in ${Math.ceil(remaining / (60 * 1000))} minutes`;
        } else if (route.currentStatus === 'Completed') {
            eta = 'Journey completed';
        }
        res.json({
            routeId: route.routeId,
            from: route.from,
            to: route.to,
            plannedDeparture: route.departureTime,
            currentStatus: route.currentStatus,
            actualStartTime: route.actualStartTime,
            actualEndTime: route.actualEndTime,
            eta: eta,
            lastUpdated: route.lastStatusUpdate
        });
    } catch (error) {
        res.status(500).json({ message: 'Failed to fetch route status' });
    }
});

app.delete("/api/bookings/:bookingId", async (req, res) => {
    const { bookingId } = req.params;
    const { studentId } = req.body;
    try {
        const booking = await Booking.findOne({ _id: bookingId });
        if (!booking) {
            return res.status(404).json({ success: false, message: "Booking not found" });
        }
        if (booking.studentId !== studentId) {
            return res.status(403).json({ success: false, message: "Unauthorized action" });
        }
        booking.status = "Cancelled";
        await booking.save();
        res.json({ success: true, message: "Booking cancelled successfully" });
    } catch (error) {
        console.error("Cancel Booking Error:", error);
        res.status(500).json({ success: false, message: "Server error" });
    }
});

app.get("/api/bookings/student/:studentId", async (req, res) => {
    try {
        const bookings = await Booking.find({
            studentId: req.params.studentId,
            status: { $ne: "Cancelled" }
        }).sort({ createdAt: -1 });

        const detailedBookings = await Promise.all(
            bookings.map(async (b) => {
                const route = await Route.findById(b.routeId);
                return {
                    bookingId: b._id,
                    // Keep the MongoDB routeId for lookups on the client
                    routeId: b.routeId,
                    // Add a human-friendly route code for UI (e.g., R01 / R1700...)
                    routeCode: route?.routeId,
                    from: route?.from,
                    to: route?.to,
                    departure: route?.departureTime,
                    driverAssigned: route?.driverAssigned,
                    time: b.time,
                    status: b.status,
                    routeStatus: route?.currentStatus || "Scheduled",
                    bookedAt: b.createdAt
                };
            })
        );
        res.json(detailedBookings);
    } catch (error) {
        console.error("View Bookings Error:", error);
        res.status(500).json({ message: "Failed to load bookings" });
    }
});

app.get("/api/driver/status/:driverId", async (req, res) => {
    try {
        const routes = await Route.find({
            driverAssigned: req.params.driverId
        }).sort({ departureTime: 1 });

        if (!routes || routes.length === 0) {
            return res.json({
                driverId: req.params.driverId,
                status: "No active routes"
            });
        }

        const currentRoute = routes.find(
            r => r.currentStatus !== "Completed" && r.currentStatus !== "Cancelled"
        ) || routes[0];

        res.json({
            driverId: req.params.driverId,
            routeId: currentRoute.routeId,
            from: currentRoute.from,
            to: currentRoute.to,
            departure: currentRoute.departureTime,
            currentStatus: currentRoute.currentStatus || "Scheduled",
            lastUpdated: currentRoute.lastStatusUpdate
        });
    } catch (error) {
        console.error("Track Driver Status Error:", error);
        res.status(500).json({ message: "Failed to track driver status" });
    }
});

// ==============================
// DRIVER
// ==============================
app.get("/api/driver/my-route/:driverId", async (req, res) => {
  try {
    const routes = await Route.find({
      driverAssigned: req.params.driverId
    }).sort({ departureTime: 1 });
    if (!routes || routes.length === 0) {
      return res.json([]);
    }
    res.json(routes.map(route => ({
      routeId: route.routeId,
      from: route.from,
      to: route.to,
      departure: route.departureTime,
      currentStatus: route.currentStatus
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to load routes" });
  }
});

// ==============================
// DRIVER: UPDATE STATUS (SECURED)
// ==============================
app.put('/api/driver/update-status/:routeId', async (req, res) => {
    const { routeId } = req.params;
    const { status } = req.body;

    try {
        // 1. Find the route first to check its CURRENT status
        const route = await Route.findOne({ routeId });

        if (!route) {
            return res.status(404).json({ success: false, message: 'Route not found' });
        }

        // ====================================================
        // 🛑 LOGIC GUARD: PREVENT RESTARTING FINISHED TRIPS
        // ====================================================
        if (route.currentStatus === 'Completed') {
            return res.status(400).json({ 
                success: false, 
                message: 'Error: This journey is already finished. You cannot restart it.' 
            });
        }

        if (route.currentStatus === 'Cancelled') {
            return res.status(400).json({ 
                success: false, 
                message: 'Error: This journey is cancelled. Contact the coordinator.' 
            });
        }
        // ====================================================

        // 2. If clean, proceed with update
        route.currentStatus = status;
        route.lastStatusUpdate = new Date();

        if (status === 'Journey Started') {
            route.actualStartTime = new Date();
        }
        if (status === 'Completed') {
            route.actualEndTime = new Date();
        }

        await route.save();

        res.json({ success: true, message: `Status updated to: ${status}` });

    } catch (error) {
        console.error('Status Update Error:', error);
        res.status(500).json({ success: false, message: 'Failed to update status' });
    }
});

app.get('/api/driver/available-routes', async (req, res) => {
    try {
        const availableRoutes = await Route.find({
            $or: [
                { driverAssigned: { $exists: false } },
                { driverAssigned: '' },
                { driverAssigned: null },
                { currentStatus: 'Cancelled' },
                { currentStatus: 'Completed' }
            ]
        }).sort({ departureTime: 1 }).limit(5);
        if (availableRoutes.length === 0) {
            return res.json({ success: false, message: 'No available routes at the moment' });
        }
        res.json({
            success: true,
            routes: availableRoutes.map(route => ({
                routeId: route.routeId,
                from: route.from,
                to: route.to,
                departureTime: route.departureTime,
                currentDriver: route.driverAssigned || 'None',
                status: route.currentStatus || 'Scheduled'
            }))
        });
    } catch (error) {
        console.error('Available routes error:', error);
        res.status(500).json({ success: false, message: 'Failed to load available routes' });
    }
});

app.post('/api/driver/accept-route/:routeId', async (req, res) => {
    try {
        const routeId = req.params.routeId;
        const { driverId } = req.body;
        const route = await Route.findOne({ routeId });
        if (!route) {
            return res.status(404).json({ success: false, message: 'Route not found' });
        }
        const driver = await User.findOne({ userId: driverId, role: 'Driver' });
        if (!driver) {
            return res.json({ success: false, message: 'Driver not found' });
        }
        route.driverAssigned = driverId;
        route.currentStatus = 'Scheduled';
        route.lastStatusUpdate = new Date();
        await route.save();
        res.json({
            success: true,
            message: 'Route assigned successfully',
            route: { routeId: route.routeId, from: route.from, to: route.to, departureTime: route.departureTime }
        });
    } catch (error) {
        console.error('Accept route error:', error);
        res.status(500).json({ success: false, message: 'Failed to accept route' });
    }
});

app.post('/api/driver/notify-coordinator', async (req, res) => {
    try {
        const { driverId, message } = req.body;
        res.json({ success: true, message: 'Coordinator notified successfully' });
    } catch (error) {
        console.error('Notify coordinator error:', error);
        res.status(500).json({ success: false, message: 'Failed to notify coordinator' });
    }
});

// ==============================
// INCIDENT REPORTING APIS
// ==============================
app.post('/api/incidents/report', async (req, res) => {
    try {
        const { driverId, reporterId, reporterRole, routeId, type, severity, description, status } = req.body;
        if (!routeId || !type || !severity || !description || !(driverId || reporterId)) {
            return res.status(400).json({ success: false, message: 'Missing required fields' });
        }
        const reporter = reporterId || driverId;
        const role = reporterRole || (driverId ? 'Driver' : 'Student');
        const incidentId = `INC${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 100)}`;
        const incident = new Incident({
            incidentId,
            driverId: driverId || reporter,
            reporterId: reporter,
            reporterRole: role,
            routeId: routeId || null,
            type,
            severity: severity || 'Medium',
            description,
            status: status || 'pending',
            reportedAt: new Date()
        });
        await incident.save();
        res.json({ success: true, message: 'Incident reported successfully', incidentId: incidentId });
    } catch (error) {
        console.error('Incident report error:', error);
        res.status(500).json({ success: false, message: 'Failed to report incident' });
    }
});

// ================================
// COORDINATOR
// ================================
app.get("/api/drivers", async (req, res) => {
  try {
    const drivers = await User.find({ role: "Driver" }, { userId: 1, fullName: 1, _id: 0 });
    res.json(drivers.map(d => ({ userId: d.userId, name: d.fullName })));
  } catch (err) {
    res.status(500).json({ message: "Failed to load drivers" });
  }
});

app.post("/api/routes", async (req, res) => {
  // 1. Get capacity from the request body
  const { from, to, departure, driverId, capacity } = req.body;
  
  if (!from || !to || !departure || !driverId) {
    return res.status(400).json({ success: false, message: "All fields are required" });
  }

  try {
    // 🛑 LOGIC FIX: Check if driver is already booked at this time
    // We look for any active route (not cancelled/completed) assigned to this driver at the same time
    const conflict = await Route.findOne({ 
        driverAssigned: driverId, 
        departureTime: departure,
        currentStatus: { $nin: ['Cancelled', 'Completed'] } 
    });

    if (conflict) {
        return res.status(400).json({ 
            success: false, 
            message: `Driver ${driverId} is already driving Route ${conflict.routeId} at ${departure}.` 
        });
    }

    // 2. Create the route with the Capacity limit (Default to 24 if empty)
    const newRoute = new Route({ 
        routeId: `R${Date.now()}`, 
        from, 
        to, 
        departureTime: departure, 
        driverAssigned: driverId,
        capacity: capacity || 24 // <--- NEW: Saves the seat limit
    });
    
    await newRoute.save();
    
    // Send Notification
    await Notification.create({
        userId: driverId,
        title: "New Route Assigned",
        message: `You have been assigned to route ${newRoute.routeId} (${from} → ${to})`,
        isRead: false
    });

    res.json({ success: true, message: "Route created successfully" });

  } catch (err) {
    console.error("Create Route Error:", err);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// DELETE ROUTE
app.delete('/api/routes/:id', async (req, res) => {
  const { id } = req.params;

  try {
    // 1. Try to delete by MongoDB _id (Standard)
    let deletedRoute = await Route.findByIdAndDelete(id);

    // 2. If not found, try to delete by custom routeId (Fallback)
    if (!deletedRoute) {
      deletedRoute = await Route.findOneAndDelete({ routeId: id });
    }

    if (!deletedRoute) {
      return res.status(404).json({ success: false, message: "Route not found" });
    }

    // 3. OPTIONAL: Clean up related bookings? 
    // If you want to cancel all student bookings for this route automatically:
    await Booking.updateMany(
      { routeId: deletedRoute._id }, 
      { status: 'Cancelled' }
    );

    res.json({ success: true, message: "Route deleted successfully" });

  } catch (err) {
    console.error("Delete Error:", err);
    res.status(500).json({ success: false, message: "Server error during deletion" });
  }
});
app.put("/api/routes/:id", async (req, res) => {
  const { from, to, departure, driverId } = req.body;
  try {
    await Route.updateOne({ routeId: req.params.id }, { from, to, departureTime: departure, driverAssigned: driverId });
    await Notification.create({
        userId: driverId,
        title: "Route Assignment Updated",
        message: `You have been assigned to route ${req.params.id} (${from} → ${to})`,
        isRead: false
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
});

app.get('/api/incidents', async (req, res) => {
    try {
        const incidents = await Incident.find({}).sort({ reportedAt: -1 });
        res.json(incidents);
    } catch (error) {
        console.error('Get incidents error:', error);
        res.status(500).json({ message: 'Failed to load incidents' });
    }
});

app.get('/api/incidents/:id', async (req, res) => {
    try {
        const incident = await Incident.findOne({ $or: [{ incidentId: req.params.id }, { _id: req.params.id }] });
        if (!incident) return res.status(404).json({ message: 'Incident not found' });
        res.json(incident);
    } catch (error) {
        console.error('Get incident error:', error);
        res.status(500).json({ message: 'Failed to load incident' });
    }
});

app.put('/api/incidents/:id/approve', async (req, res) => {
  try {
    const incident = await Incident.findOneAndUpdate(
      { $or: [{ incidentId: req.params.id }, { _id: req.params.id }] },
      { status: 'approved', reviewedAt: new Date() },
      { new: true }
    );

    if (!incident) return res.status(404).json({ success: false, message: "Incident not found" });

    await Notification.create({
      userId: incident.reporterId,
      title: "Incident Approved",
      message: `Your incident report (${incident.incidentId}) has been approved.`,
      isRead: false
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
});

app.put('/api/incidents/:id/reject', async (req, res) => {
  try {
    const incident = await Incident.findOneAndUpdate(
      { $or: [{ incidentId: req.params.id }, { _id: req.params.id }] },
      { status: 'rejected', reviewedAt: new Date() },
      { new: true }
    );

    if (!incident) return res.status(404).json({ success: false, message: "Incident not found" });

    await Notification.create({
      userId: incident.reporterId,
      title: "Incident Rejected",
      message: `Your incident report (${incident.incidentId}) has been rejected.`,
      isRead: false
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
});

app.put('/api/incidents/:id/investigate', async (req, res) => {
    try {
        const { status, coordinatorNotes } = req.body;
        await Incident.findOneAndUpdate(
            { $or: [{ incidentId: req.params.id }, { _id: req.params.id }] },
            { status: status || 'under_review', coordinatorNotes: coordinatorNotes, reviewedAt: new Date() }
        );
        res.json({ success: true, message: 'Incident marked for investigation' });
    } catch (error) {
        console.error('Investigate incident error:', error);
        res.status(500).json({ success: false, message: 'Failed to update incident' });
    }
});

// CREATE BOOKING (With Full Bus Check)
app.post('/api/bookings', async (req, res) => {
  const { userId, routeId, studentName } = req.body;

  try {
    // 1. Find the route to check its capacity
    const route = await Route.findById(routeId);
    if (!route) {
      return res.status(404).json({ success: false, message: "Route not found" });
    }

    // 2. Count existing bookings for this route
    const currentBookings = await Booking.countDocuments({ routeId: routeId });
    const maxSeats = route.capacity || 24;

    // 3. REJECT if full
    if (currentBookings >= maxSeats) {
      return res.status(400).json({ 
        success: false, 
        message: "❌ Booking Failed: This bus is fully booked!" 
      });
    }

    // 4. If space exists, create the booking
    const newBooking = new Booking({
      userId,
      routeId, // Stores the MongoDB _id of the route
      studentName,
      status: 'Confirmed'
    });

    await newBooking.save();
    res.json({ success: true, message: "Booking confirmed!" });

  } catch (err) {
    console.error("Booking Error:", err);
    res.status(500).json({ success: false, message: "Booking failed" });
  }
});

// ==============================
// ADMIN
// ==============================
app.post("/api/admin/create-user", async (req, res) => {
    const { name, userId, password, role } = req.body;
    if (!name || !userId || !password || !role) {
        return res.status(400).json({ success: false, message: "All fields are required" });
    }
    if (!["Driver", "Coordinator"].includes(role)) {
        return res.status(400).json({ success: false, message: "Invalid role" });
    }
    try {
        const exists = await User.findOne({ userId });
        if (exists) return res.status(400).json({ success: false, message: "User ID already exists" });
        const hash = await bcrypt.hash(password, 10);
        const newUser = new User({ userId, fullName: name, passwordHash: hash, role });
        await newUser.save();
        res.json({ success: true, message: `${role} account created successfully` });
    } catch (err) {
        console.error("Admin Create User Error:", err);
        res.status(500).json({ success: false, message: "Server error" });
    }
});

app.get("/api/admin/users", async (req, res) => {
  try {
    const users = await User.find({}, "-passwordHash");
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: "Failed to load users" });
  }
});

app.get("/api/admin/users/:userId", async (req, res) => {
  try {
    const user = await User.findOne({ userId: req.params.userId }, "-passwordHash");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Failed to load user" });
  }
});

app.put("/api/admin/users/:userId", async (req, res) => {
  // 1. Get all potential fields, including password
  const { fullName, role, email, phone, age, licenseNumber, password } = req.body;
  
  try {
    // 2. Create the update object
    const updateData = { fullName, role, email, phone, age, licenseNumber };

    // 3. IMPORTANT: Check if a new password was provided
    if (password && password.trim() !== "") {
        // 4. Encrypt the password before saving
        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(password, salt);
        // 5. Add the hashed password to the database update
        updateData.passwordHash = hash; 
    }

    // 6. Run the update
    await User.findOneAndUpdate(
        { userId: req.params.userId }, 
        { $set: updateData }
    );
    
    res.json({ success: true });
  } catch (err) {
    console.error("User Update Error:", err);
    res.status(500).json({ message: "Update failed" });
  }
});

app.put("/api/admin/users/:userId/password", async (req, res) => {
  const { password } = req.body;
  try {
    const hash = await bcrypt.hash(password, 10);
    await User.findOneAndUpdate({ userId: req.params.userId }, { passwordHash: hash });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Password reset failed" });
  }
});

app.delete("/api/admin/users/:userId", async (req, res) => {
  try {
    await User.findOneAndDelete({ userId: req.params.userId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: "Delete failed" });
  }
});

app.get("/api/notifications/:userId", async (req, res) => {
  try {
    const notes = await Notification.find({ userId: req.params.userId }).sort({ createdAt: -1 });
    res.json(notes);
  } catch (err) {
    res.status(500).json({ message: "Failed to load notifications" });
  }
});

app.put("/api/notifications/read/:userId", async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.params.userId, isRead: false }, { isRead: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
});

// =======================
// START SERVER
// =======================
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});