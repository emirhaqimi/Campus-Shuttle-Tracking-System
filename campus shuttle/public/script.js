// script.js
const PAGE = document.body.dataset.page;

let routes = [];

// -------- Helper to call backend --------
async function fetchJSON(url, options = {}) {
  const token = localStorage.getItem("userToken");

  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed");
  return data;
}


function getLoggedUser() {
  const role = localStorage.getItem("userRole");
  const token = localStorage.getItem("userToken");
  const userId = localStorage.getItem("userId"); // ✅ FIX

  if (!role || !token || !userId) return null;
  return { role, token, userId };
}

const NAME_REGEX = /^[A-Za-z\s]{1,50}$/;

function isValidName(value) {
  return NAME_REGEX.test(value);
}

function parseAgeValue(value) {
  if (value === "") return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return NaN;
  return num;
}

function isValidAge(age, min = 0, max = 100) {
  return Number.isInteger(age) && age >= min && age <= max;
}







// ===== Booking form (require login as student, show POPUP only) =====
// ===== Booking form (require login as student, show POPUP only) =====
function initBookingForm() {
  const bookingForm = document.getElementById("bookingForm");
  const bookingMessage = document.getElementById("bookingMessage");

  if (!bookingForm || !bookingMessage) return;
  if (bookingForm.dataset.bound === "true") return;
  bookingForm.dataset.bound = "true";

  bookingForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    // clear any old success/error text under the form
    bookingMessage.textContent = "";

    const user = getLoggedUser();
    if (!user || user.role !== "Student") {
      showLoginModal();
      return;
    }

    try {
      const studentNameEl = document.getElementById("studentName");
      const studentIdEl = document.getElementById("studentId");
      const routeSelect = document.getElementById("routeSelect");
      const timeSelect = document.getElementById("timeSelect");

      const studentName = studentNameEl ? studentNameEl.value.trim() : "";
      const studentId = studentIdEl ? studentIdEl.value.trim() : "";
      const routeId = routeSelect ? routeSelect.value : "";
      const time = timeSelect?.value || routeSelect?.selectedOptions?.[0]?.dataset?.departure || "";

      const res = await fetchJSON("/api/bookings", {
        method: "POST",
        body: JSON.stringify({ studentId, routeId, time }),
      });

      // === SUCCESS ===
      bookingMessage.style.color = "#0a7b28";
      bookingMessage.textContent = "Booking confirmed! Booking ID: " + (res.booking?._id || res.booking?.id || "");
      
      // 1. Refresh My Bookings list
      loadMyBookings();
      
      // 2. Refresh the Schedule Table (UPDATES SEAT COUNT INSTANTLY) <--- THIS WAS MISSING
      loadBookingSchedule(); 

      bookingForm.reset();
      
      // Restore readonly fields cleared by reset
      if (typeof loadStudentProfile === "function") {
        loadStudentProfile();
      } else {
        if (studentNameEl) studentNameEl.value = studentName;
        if (studentIdEl) studentIdEl.value = studentId;
      }
    } catch (err) {
      bookingMessage.style.color = "#b00020";
      bookingMessage.textContent = err.message;
    }
  });
}


// ===== Tracking (R01 example) =====
async function loadTracking() {
  const title = document.getElementById("trackingRouteTitle");
  const locSpan = document.getElementById("trackingCurrentLocation");
  const etaSpan = document.getElementById("trackingEta");
  const statusSpan = document.getElementById("trackingStatus");

  if (!title || !locSpan) return;

  try {
    const loc = await fetchJSON("/api/location/R01");
    title.textContent = `Shuttle ${loc.routeId} - Main Gate → Faculty of IT`;
    locSpan.textContent = loc.currentLocation || "Unknown";
    etaSpan.textContent = loc.etaMinutes
      ? `${loc.etaMinutes} minutes`
      : "Unknown";
    statusSpan.textContent = loc.status || "Unknown";
  } catch (err) {
    locSpan.textContent = "No live location yet.";
    etaSpan.textContent = "-";
    statusSpan.textContent = "-";
  }
}

// ===== Dashboard (simple summary) =====
async function loadDashboardSummary() {
  const summaryRow = document.createElement("tr");
  try {
    const data = await fetchJSON("/api/dashboard-summary");
    summaryRow.innerHTML = `
      <td colspan="5">
        Total Routes: ${data.totalRoutes} | 
        Total Bookings: ${data.totalBookings} | 
        Total Incidents: ${data.totalIncidents}
      </td>
    `;
  } catch (err) {
    summaryRow.innerHTML = `<td colspan="5">Dashboard summary unavailable.</td>`;
  }
  const adminBody = document.getElementById("adminRoutesBody");
  if (adminBody) adminBody.appendChild(summaryRow);
}
function showLoginModal() {
  const modal = document.getElementById("loginModal");
  if (modal) modal.classList.remove("hidden");
}

function initLoginModal() {
  const modal = document.getElementById("loginModal");
  const btn = document.getElementById("loginModalBtn");
  if (!modal || !btn) return;

  btn.addEventListener("click", () => {
    modal.classList.add("hidden");

    // scroll user to login section
    const loginSection = document.getElementById("login");
    if (loginSection) {
      loginSection.scrollIntoView({ behavior: "smooth" });
    }
  });
}
function initMMUMap() {
       if (window._mmuMapInited) return;   // ✅ prevent double init
    window._mmuMapInited = true;
    if (typeof L === "undefined" || !document.getElementById('mmuMap')) return;

    // 1. Setup Map - Centered on MMU Cyberjaya
    const mmuCenter = [2.9275, 101.6415];
    const map = L.map("mmuMap", { zoomControl: false }).setView(mmuCenter, 17);
window._mmuMapInstance = map;

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png').addTo(map);

    // 2. Define the path (The Loop around MMU)
    const routePath = [
        [2.92523, 101.64041], // Gate
        [2.92711, 101.64155], // Engineering
        [2.92855, 101.64233], // FCM
        [2.92988, 101.64100], // Hostels
        [2.92755, 101.63955], // Sports Center
        [2.92523, 101.64041]  // Return to Gate
    ];

    const busColors = [
        "#3450a1",
        "#ffb703",
        "#4CAF50",
        "#ef4444",
        "#22c55e",
        "#0ea5e9",
        "#a855f7",
        "#f97316"
    ];

    const clearBuses = () => {
        if (window._mmuBusIntervals) {
            window._mmuBusIntervals.forEach(id => clearInterval(id));
        }
        window._mmuBusIntervals = [];

        if (window._mmuBusMarkers) {
            window._mmuBusMarkers.forEach(marker => {
                if (marker && map.hasLayer(marker)) map.removeLayer(marker);
            });
        }
        window._mmuBusMarkers = [];
    };

    // 3. Helper to create and animate a bus
    const spawnBus = (name, color, startStep) => {
        const icon = L.divIcon({
            html: `<div style="background:${color}; color:white; width:34px; height:34px; border-radius:50%; border:3px solid white; display:flex; align-items:center; justify-content:center; box-shadow:0 4px 10px rgba(0,0,0,0.2); transition: all 1s linear;">
                    <i class="fas fa-bus" style="font-size:14px;"></i>
                   </div>`,
            iconSize: [34, 34],
            className: ''
        });
        
        let marker = L.marker(routePath[startStep], { icon }).addTo(map).bindPopup(`<b>Shuttle ${name}</b>`);
        let currentStep = startStep;
        if (!window._mmuBusMarkers) window._mmuBusMarkers = [];
        window._mmuBusMarkers.push(marker);

        // Move the bus every 4 seconds
        const intervalId = setInterval(() => {
            currentStep = (currentStep + 1) % routePath.length;
            marker.setLatLng(routePath[currentStep]);
        }, 4000);
        if (!window._mmuBusIntervals) window._mmuBusIntervals = [];
        window._mmuBusIntervals.push(intervalId);
    };

    const renderMMUBuses = (count) => {
        clearBuses();
        if (!count || count <= 0) return;

        for (let i = 0; i < count; i++) {
            const color = busColors[i % busColors.length];
            const startStep = i % routePath.length;
            const label = `B-${String(i + 1).padStart(2, "0")}`;
            spawnBus(label, color, startStep);
        }
    };

    window.renderMMUBuses = renderMMUBuses;
    renderMMUBuses(3);
    
    // Call your existing list loader to fill the sidebar
    if (typeof loadTrackingShuttleList === "function") loadTrackingShuttleList();
}




async function loadMyBookings() {
  const tbody = document.getElementById("myBookingsBody");
  if (!tbody) return;

  const user = getLoggedUser();
  if (!user || user.role !== "Student") return;

  try {
    // 1. Fetch Bookings and All Routes/Drivers in parallel for speed
    const [bookings, routes, driverMap] = await Promise.all([
        fetchJSON(`/api/bookings/student/${user.userId}`),
        fetchJSON("/api/routes"),
        loadDriverNameMap() // Uses your existing helper
    ]);

    if (bookings.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="padding: 60px; text-align: center; color: #64748b; font-size: 1.1rem;">No reservations found. Start by booking a seat!</td></tr>`;
      return;
    }

    // 2. Create a Map of Routes for easy lookup
    const routeMap = {};
    routes.forEach(r => {
        // Map by both _id and routeId to be safe
        routeMap[r._id] = r;
        routeMap[r.routeId] = r; 
        if (r.id) routeMap[r.id] = r;
    });

    tbody.innerHTML = bookings.map(b => {
      // 3. Look up the LIVE route data
      // Try finding route by ID stored in booking
      const liveRoute = routeMap[b.routeId] || routeMap[b.route_id]; 
      
      // 4. Determine Details (Prefer live data, fallback to booking data)
      const from = liveRoute ? liveRoute.from : (b.from || "Unknown");
      const to = liveRoute ? liveRoute.to : (b.to || "Unknown");
      const driverId = liveRoute ? (liveRoute.driverAssigned || liveRoute.driver) : (b.driver || "Unassigned");
      const driverName = resolveDriverName(driverId); // Get real name
      
      // 5. Determine Status
      // If the ROUTE is Cancelled, the booking is effectively Cancelled
      let displayStatus = "Scheduled";
      
      if (b.status === "Cancelled") {
          displayStatus = "Cancelled"; // User cancelled it
      } else if (liveRoute) {
          // If route exists, use its live status
          displayStatus = liveRoute.currentStatus || "Scheduled";
      } else {
          // Route deleted or missing?
          displayStatus = "Unknown / Ended"; 
      }

      const statusColor = getStatusColor(displayStatus);
      const isCancellable = displayStatus !== 'Cancelled' && displayStatus !== 'Completed';
      const bookingId = b.bookingId || b._id || b.id;

      return `
        <tr style="border-bottom: 1px solid rgba(0,0,0,0.03); transition: background 0.3s ease;">
          <td style="padding: 25px;">
            <div style="font-weight: 700; color: #3450a1;">${(liveRoute && (liveRoute.routeId || liveRoute.id)) ? (liveRoute.routeId || liveRoute.id) : (b.routeId || 'Bus')}</div>
            <span style="font-size: 0.75rem; color: #999; font-family: monospace;">#${String(bookingId).slice(-6).toUpperCase()}</span>
          </td>
          <td>
            <div style="font-weight: 600; color: #333;">${from} <i class="fas fa-arrow-right" style="font-size: 0.8rem; color: #aaa; margin: 0 5px;"></i> ${to}</div>
            <div style="font-size: 0.85rem; color: #64748b; margin-top: 4px;">
              <i class="fas fa-user-circle"></i> Driver: ${driverName}
            </div>
          </td>
          <td style="color: #3450a1; font-weight: 700; font-size: 1.1rem;">
            <i class="far fa-clock" style="margin-right: 5px; opacity: 0.5;"></i> ${b.time}
          </td>
          <td>
            <span style="background: ${statusColor}; color: white; padding: 6px 14px; border-radius: 50px; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; box-shadow: 0 4px 10px rgba(0,0,0,0.1); white-space: nowrap; display: inline-block;">
              ${displayStatus}
            </span>
          </td>
          <td style="text-align: center;">
            ${isCancellable ? `
              <button class="btn-cancel-premium" onclick="cancelBooking('${bookingId}')">
                <i class="fas fa-times-circle"></i> Cancel
              </button>
            ` : `<span style="color: #cbd5e1; font-size: 0.85rem; font-style: italic;">--</span>`}
          </td>
        </tr>
      `;
    }).join("");

  } catch (err) {
    console.error("Load My Bookings Error:", err);
    tbody.innerHTML = `<tr><td colspan="5" style="padding: 40px; text-align: center; color: #dc3545;">Error synchronizing history.</td></tr>`;
  }
}
// ==============================
// STUDENT: HOME SCHEDULE (FIXED)
// ==============================
async function loadStudentSchedule() {
  const tbody = document.getElementById("scheduleBody");
  const heroRoute = document.getElementById("heroRoute");
  const heroDeparture = document.getElementById("heroDeparture");
  const heroStatus = document.getElementById("heroStatus");

  if (!tbody) return;

  try {
    const routesData = await fetchJSON("/api/routes");
    let routes = Array.isArray(routesData) ? routesData : [];

    // ✅ FIX: Remove 'Cancelled' routes from the public schedule
    routes = routes.filter(r => r.currentStatus !== 'Cancelled');

    if (routes.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 30px; color: #64748b;">No routes available right now.</td></tr>`;
      if (heroRoute) heroRoute.textContent = "No routes";
      if (heroDeparture) heroDeparture.textContent = "-";
      if (heroStatus) heroStatus.textContent = "-";
      return;
    }

    // Sort by departure time
    routes.sort((a, b) => {
      const timeA = a.departureTime || a.departure || "00:00";
      const timeB = b.departureTime || b.departure || "00:00";
      return timeA.localeCompare(timeB);
    });

    // Update Hero Section (Next upcoming bus)
    const next = routes[0];
    if (heroRoute) heroRoute.textContent = `${next.from} → ${next.to}`;
    if (heroDeparture) heroDeparture.textContent = next.departureTime || next.departure || "-";
    if (heroStatus) heroStatus.textContent = next.currentStatus || "Scheduled";

    // Populate Table
    tbody.innerHTML = routes.map(route => `
      <tr>
        <td><strong>${route.routeId || route.id || 'Bus'}</strong></td>
        <td>${route.from}</td>
        <td>${route.to}</td>
        <td style="color: #3450a1; font-weight: 600;">${route.departureTime || route.departure}</td>
        <td style="text-align: center;">
          <button class="btn-primary" 
                  onclick="selectRouteForBooking('${route._id}')" 
                  style="padding: 8px 16px; border-radius: 10px; font-size: 0.85rem;">
            <i class="fas fa-ticket-alt"></i> Book
          </button>
        </td>
      </tr>
    `).join("");

  } catch (err) {
    console.error("Home schedule load error:", err);
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 30px; color: #dc3545;">Failed to load routes.</td></tr>`;
  }
}

async function cancelBooking(id) {
  if (!confirm("Are you sure you want to cancel this booking?")) return;
  const user = getLoggedUser();
  if (!user || user.role !== "Student") return;

  try {
    await fetchJSON(`/api/bookings/${id}`, {
      method: "DELETE",
      body: JSON.stringify({ studentId: user.userId })
    });

    alert("Booking cancelled.");
    loadMyBookings(); // refresh table
  } catch (err) {
    alert("Failed to cancel booking: " + err.message);
  }
}

async function loadRoutes() {
  const coordinatorTbody = document.getElementById("coordinatorRoutesBody");
  const adminTbody = document.getElementById("adminRoutesBody");
  const tbody = coordinatorTbody || adminTbody;

  if (!tbody) return;

  const role = localStorage.getItem("userRole");

  try {
    const fetchedData = await fetchJSON("/api/routes");
    
    // Clear table and update global variable
    tbody.innerHTML = "";
    routes = fetchedData; 

    const deleteBtn = document.getElementById("deleteSelectedBtn");
    const selectAll = document.getElementById("selectAllRoutes");

    // ============================
    // 1. ADMIN VIEW (Read-Only)
    // ============================
    if (role === "Admin") {
      routes.forEach(route => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td>${route.routeId || route.id || 'N/A'}</td>
          <td>${route.from}</td>
          <td>${route.to}</td>
          <td>${route.departureTime || route.departure || '-'}</td>
          <td>${route.driverAssigned || route.driver || 'Unassigned'}</td>
        `;
        tbody.appendChild(tr);
      });
      return;
    }

    // ============================
    // 2. COORDINATOR VIEW (Editable)
    // ============================
    
    // Reset Bulk Delete Button State
 // ============================
    // 2. COORDINATOR VIEW (Editable)
    // ============================
    
    if (deleteBtn) {
      deleteBtn.style.display = "none";
      deleteBtn.disabled = true;
    }
    if (selectAll) selectAll.checked = false;

    routes.forEach(route => {
      const tr = document.createElement("tr");
      
      // Calculate Seats
      const max = route.capacity || 24;
      const booked = route.bookedCount || 0;
      const available = max - booked;
      const isFull = available <= 0;

      // Color Badge for Seats
      const seatBadgeColor = isFull ? '#ffebee' : (available < 5 ? '#fff3e0' : '#e8f5e9');
      const seatTextColor = isFull ? '#c62828' : (available < 5 ? '#ef6c00' : '#2e7d32');

      tr.innerHTML = `
        <td style="text-align: center;">
          <input type="checkbox" class="routeCheckbox" value="${route._id}">
        </td>
        <td style="font-weight: 600; color: #3450a1;">${route.routeId || route.id || 'N/A'}</td> 
        <td>${route.from}</td>
        <td>${route.to}</td>
        <td style="font-weight: 500;">${route.departureTime || route.departure || '-'}</td>
        <td>
            <span style="display: inline-flex; align-items: center; gap: 5px; background: #f1f5f9; padding: 4px 10px; border-radius: 20px; font-size: 0.85rem;">
                <i class="fas fa-id-badge" style="color: #64748b;"></i> ${route.driverAssigned || route.driver || 'Unassigned'}
            </span>
        </td>
        
        <td style="text-align: center;">
            <span style="background: ${seatBadgeColor}; color: ${seatTextColor}; padding: 5px 12px; border-radius: 12px; font-weight: 700; font-size: 0.85rem; border: 1px solid ${seatTextColor}20;">
                ${isFull ? 'FULL' : `${available}/${max}`}
            </span>
        </td>

        <td style="text-align: center;">
          <button class="btn-small btn-edit" onclick="editRoute('${route._id}')" style="margin-right: 5px;">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn-small btn-delete" onclick="deleteRoute('${route._id}')">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      `;
      tbody.appendChild(tr);
    });

    // ============================
    // 3. BULK DELETE LOGIC
    // ============================
    if (deleteBtn && selectAll) {
      const updateBulkBtnVisibility = () => {
        const checkedCount = document.querySelectorAll(".routeCheckbox:checked").length;
        // Show button only if 2 or more are checked
        deleteBtn.style.display = checkedCount >= 2 ? "inline-block" : "none";
        deleteBtn.disabled = checkedCount < 2;
      };

      // Listen for individual checkbox clicks
      tbody.onchange = (e) => {
        if (e.target.classList.contains("routeCheckbox")) {
          updateBulkBtnVisibility();
        }
      };

      // Listen for "Select All" click
      selectAll.onclick = () => {
        const allBoxes = document.querySelectorAll(".routeCheckbox");
        allBoxes.forEach(cb => (cb.checked = selectAll.checked));
        updateBulkBtnVisibility();
      };
    }

  } catch (err) {
    console.error("loadRoutes error:", err);
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:red;">Error loading routes.</td></tr>`;
  }
}
// ================================
// COORDINATOR: LOAD DRIVERS
// ================================
let driversLoaded = false;

async function loadDriversForCoordinator() {
  if (driversLoaded) return;
  driversLoaded = true;

  const driverSelect = document.getElementById("driverSelect");
  if (!driverSelect) return;

  driverSelect.innerHTML = '<option value="">-- Select Driver --</option>';

  try {
    const drivers = await fetchJSON("/api/drivers");
    const seen = new Set();

    drivers.forEach(driver => {
      const id = driver.userId || driver.id;
      if (!id || seen.has(id)) return;

      seen.add(id);

      const opt = document.createElement("option");
      opt.value = id;
      opt.textContent = `${id} - ${driver.fullName || driver.name || driver.username || ""}`;
      driverSelect.appendChild(opt);
    });
  } catch (err) {
    console.error("Load drivers failed", err);
  }
}


function initCreateRouteForm() {
  const form = document.getElementById("createRouteForm");
  const msg = document.getElementById("createRouteMessage");

  if (!form) return;

form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (msg) msg.textContent = "";

    const from = document.getElementById("fromLocation").value;
    const to = document.getElementById("toLocation").value;
    const driverId = document.getElementById("driverSelect").value;
    const departure = document.getElementById("departureTime").value;
    // NEW: Get the seat limit input
    const capacity = document.getElementById("routeCapacity").value; 

    if (!from || !to || !driverId || !departure) {
      if (msg) {
        msg.style.color = "red";
        msg.textContent = "Please fill in all fields.";
      }
      return;
    }

    try {
      const isEdit = !!window.editingRouteId;
      const editedId = window.editingRouteId;

      let url = "/api/routes";
      let method = "POST";

      if (isEdit) {
        url = `/api/routes/${editedId}`;
        method = "PUT";
      }

      await fetchJSON(url, {
        method,
        // NEW: Send capacity to the server
        body: JSON.stringify({ 
            from, 
            to, 
            departure, 
            driverId, 
            capacity: parseInt(capacity) || 24 
        })
      });

      showSuccessModal(
        isEdit ? "Route Updated ✅" : "Route Created ✅",
        isEdit
          ? `Route ${editedId} updated successfully.`
          : `Route assigned to ${driverId} (${from} → ${to}) at ${departure}`
      );
      
      window.editingRouteId = null;

      const submitBtn = document.querySelector("#createRouteForm button[type='submit']");
      submitBtn.textContent = "Create Route";

      form.reset();
      loadRoutes();

    } catch (err) {
      if (msg) {
        msg.style.color = "red";
        msg.textContent = err.message;
      }
    }
  });
}


function showSuccessModal(title, text) {
  const modal = document.getElementById("successModal");
  const t = document.getElementById("successTitle");
  const p = document.getElementById("successText");
  const btn = document.getElementById("successOkBtn");

  if (!modal || !t || !p || !btn) return;

  t.textContent = title || "Success ✅";
  p.textContent = text || "Done.";
  modal.classList.remove("hidden");

  btn.onclick = () => modal.classList.add("hidden");
}

// ==============================
// LOAD DRIVER ROUTES (UPDATED: Shows Location in Card)
// ==============================
async function loadDriverRoute() {
  const user = getLoggedUser();
  if (!user || user.role !== "Driver") return;

  const listContainer = document.getElementById("assignedRoutesList");
  const dashboardTbody = document.getElementById("dashboardScheduleBody");
  const emptyState = document.getElementById("noRouteState");
  
  try {
    // 1. Fetch Data
    const data = await fetchJSON(`/api/driver/my-route/${user.userId}`);

    // 2. Convert to Array
    let routes = [];
    if (Array.isArray(data)) {
        routes = data;
    } else if (data && (data.routeId || data.id)) {
        routes = [data]; 
    }

    // 3. SORT BY TIME (Earliest First)
    routes.sort((a, b) => {
        const timeA = a.departure || "00:00";
        const timeB = b.departure || "00:00";
        return timeA.localeCompare(timeB);
    });

    // 4. Handle Empty State
    if (routes.length === 0) {
      if(listContainer) listContainer.innerHTML = "";
      if(dashboardTbody) dashboardTbody.innerHTML = `<tr><td colspan="3" class="text-center" style="padding: 20px; color: #888;">No scheduled trips for today.</td></tr>`;
      if(emptyState) emptyState.classList.remove("hidden");
      
      // Update the top card for empty state
      if(document.getElementById("driverActiveRoute")) {
          const el = document.getElementById("driverActiveRoute");
          el.textContent = "No Active Route";
          el.style.fontSize = "1.2rem";
      }
      if(document.getElementById("driverNextDeparture")) {
          document.getElementById("driverNextDeparture").textContent = "-";
      }
      return;
    }

    // 5. Render Cards (Assigned Route Page)
    if(emptyState) emptyState.classList.add("hidden");
    
    if(listContainer) {
        listContainer.innerHTML = routes.map(route => {
            if (!route.routeId && !route.id) return "";
            return createTicketHTML(route, user.userId);
        }).join('');
    }

    // 6. Render Dashboard Table
    if (dashboardTbody) {
        dashboardTbody.innerHTML = routes.map(route => {
            let badgeClass = "pending"; 
            const status = route.currentStatus || "Scheduled";
            
            if (status === "Journey Started" || status === "On-going") badgeClass = "active";
            if (status === "Completed") badgeClass = "resolved";
            if (status === "Cancelled") badgeClass = "rejected";

            return `
                <tr>
                    <td style="padding: 12px; font-weight: 600; color: #333;">
                        <i class="far fa-clock" style="color: #3450a1; margin-right: 5px;"></i> ${route.departure}
                    </td>
                    <td style="padding: 12px;">
                        <div style="font-weight: 500;">${route.from} <i class="fas fa-arrow-right" style="font-size: 0.8rem; color: #aaa; margin: 0 5px;"></i> ${route.to}</div>
                        <div style="font-size: 0.75rem; color: #888;">ID: ${route.routeId || route.id}</div>
                    </td>
                    <td style="padding: 12px; text-align: center;">
                        <span class="status-badge ${badgeClass}" style="font-size: 0.75rem;">${status}</span>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // 7. Update Dashboard Stats (Next upcoming route) [CHANGED THIS SECTION]
    // Find first route that isn't completed or cancelled
    const nextRoute = routes.find(r => r.currentStatus !== 'Completed' && r.currentStatus !== 'Cancelled') || routes[0];
    
    if(nextRoute) {
        if(document.getElementById("driverActiveRoute")) {
            const el = document.getElementById("driverActiveRoute");
            // HERE IS THE FIX: Use Location instead of ID
            el.textContent = `${nextRoute.from} → ${nextRoute.to}`;
            
            // Adjust styling because text is longer than ID
            el.style.fontSize = "1.1rem"; 
            el.style.lineHeight = "1.3";
            el.style.marginTop = "5px";
        }
            
        if(document.getElementById("driverNextDeparture")) 
            document.getElementById("driverNextDeparture").textContent = nextRoute.departure;
    } else {
        if(document.getElementById("driverActiveRoute")) {
            const el = document.getElementById("driverActiveRoute");
            el.textContent = "All Done";
            el.style.fontSize = "1.5rem";
        }
        if(document.getElementById("driverNextDeparture")) document.getElementById("driverNextDeparture").textContent = "-";
    }

  } catch (err) {
    console.error("Driver route error", err);
  }
}
// Helper: Generate Ticket HTML
function createTicketHTML(route, driverId) {
    // Determine status color
    let statusColor = '#3450a1'; // Default Blue
    const s = route.currentStatus || "Scheduled";
    if(s === 'Journey Started' || s === 'On-going') statusColor = '#4CAF50'; // Green
    else if(s === 'Delayed') statusColor = '#FF9800'; // Orange
    else if(s === 'Cancelled') statusColor = '#F44336'; // Red

    return `
    <div class="card" style="position: relative; overflow: hidden; border: none; padding: 0; box-shadow: 0 15px 35px rgba(0,0,0,0.1);">
        
        <div style="background: linear-gradient(135deg, #3450a1, #5a7cf5); padding: 25px 30px; color: white; display: flex; justify-content: space-between; align-items: center;">
            <div>
                <span style="background: rgba(255,255,255,0.2); padding: 5px 12px; border-radius: 20px; font-size: 0.8rem; letter-spacing: 1px; font-weight: 500;">ROUTE ID</span>
                <h3 style="margin: 5px 0 0 0; font-size: 1.6rem; letter-spacing: 0.5px;">${route.routeId || route.id}</h3>
            </div>
            <div style="text-align: right;">
                <p style="margin: 0; font-size: 0.8rem; opacity: 0.9;">STATUS</p>
                <span class="status-badge" style="background: white; color: ${statusColor}; font-weight: 800; padding: 6px 15px; margin-top: 5px; display: inline-block;">
                    ${s}
                </span>
            </div>
        </div>

        <div style="padding: 40px 30px; background: white;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 40px; position: relative;">
                
                <div style="text-align: left; z-index: 2; width: 35%;">
                    <p style="color: #888; font-size: 0.85rem; text-transform: uppercase; font-weight: 600; margin-bottom: 5px;">Departure</p>
                    <h2 style="color: #22316f; font-size: 1.3rem; font-weight: 700; line-height: 1.2;">${route.from}</h2>
                    <div style="display: flex; align-items: center; gap: 8px; margin-top: 8px; color: #3450a1; font-weight: 600; background: #eef2ff; padding: 5px 10px; border-radius: 8px; width: fit-content;">
                        <i class="fas fa-clock"></i>
                        <span>${route.departure}</span>
                    </div>
                </div>

                <div style="flex: 1; text-align: center; position: relative; padding: 0 10px;">
                    <div style="height: 3px; background: #e0e7ff; width: 100%; position: absolute; top: 50%; left: 0; z-index: 1; border-radius: 5px;"></div>
                    <div style="background: white; border: 2px solid #e0e7ff; color: #3450a1; width: 45px; height: 45px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto; position: relative; z-index: 2; box-shadow: 0 4px 10px rgba(0,0,0,0.05);">
                        <i class="fas fa-bus" style="font-size: 1.2rem;"></i>
                    </div>
                </div>

                <div style="text-align: right; z-index: 2; width: 35%;">
                    <p style="color: #888; font-size: 0.85rem; text-transform: uppercase; font-weight: 600; margin-bottom: 5px;">Destination</p>
                    <h2 style="color: #22316f; font-size: 1.3rem; font-weight: 700; line-height: 1.2;">${route.to}</h2>
                    <div style="display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 8px; color: #666;">
                        <i class="fas fa-map-pin" style="color: #e11d48;"></i>
                        <span>Campus</span>
                    </div>
                </div>
            </div>

            <div style="border-top: 2px dashed #e5e7eb; padding-top: 25px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 15px;">
                <div>
                     <p style="font-size: 0.85rem; color: #888; margin-bottom: 3px;">Assigned Driver</p>
                     <p style="font-weight: 600; color: #333; display: flex; align-items: center; gap: 8px;">
                        <i class="fas fa-id-badge" style="color: #3450a1;"></i>
                        <span>${driverId}</span>
                     </p>
                </div>
                <button onclick="selectActiveRoute('${route.routeId || route.id}')" class="btn-primary" style="padding: 12px 30px; font-weight: 600;">
                    Manage This Journey <i class="fas fa-arrow-right" style="margin-left: 8px;"></i>
                </button>
            </div>
        </div>
    </div>`;
}

// Helper: Update Top Dashboard Stats
function updateDashboardStats(route) {
    if (route) {
        document.getElementById("driverActiveRoute").textContent = route.routeId || route.id;
        document.getElementById("driverNextDeparture").textContent = route.departure;
    } else {
        document.getElementById("driverActiveRoute").textContent = "None";
        document.getElementById("driverNextDeparture").textContent = "-";
    }
}

// Helper: Handle "Manage This Journey" click
function selectActiveRoute(routeId) {
    // Save selected route ID to localStorage or global variable so Status Page knows which one
    localStorage.setItem('activeDriverRouteId', routeId);
    
    // Switch to status tab
    showSection('status-control');
    
    // Optional: Refresh status page immediately
    if(typeof loadCurrentStatus === 'function') loadCurrentStatus();
}
// =====================
// DELETE ROUTE
// =====================
async function deleteRoute(routeId) {
    // Standard browser confirmation
    if (!confirm(`Are you sure you want to delete route ${routeId}?`)) return;

    try {
        await fetchJSON(`/api/routes/${routeId}`, { method: "DELETE" });
        
        // Immediate success feedback
        showSuccessModal("Deleted ✅", `Route ${routeId} has been removed.`);
        
        // Refresh the table
        loadRoutes(); 
        
        // Optional: Update dashboard stats since a route was removed
        loadCoordinatorDashboard(); 
    } catch (err) {
        alert("Failed to delete route: " + err.message);
    }
}





// =====================
// EDIT ROUTE
// =====================
function editRoute(routeId) {
    // 🛑 FIX: Compare using _id
    const route = routes.find(r => r._id === routeId);
    
    if (!route) {
        alert("Route data not found locally.");
        return;
    }

    document.getElementById("fromLocation").value = route.from;
    document.getElementById("toLocation").value = route.to;
    document.getElementById("departureTime").value = route.departureTime || route.departure;
    
    // Handle Driver Select logic
    const driverSelect = document.getElementById("driverSelect");
    if(driverSelect) {
        driverSelect.value = route.driverAssigned || route.driver;
    }
    
    // Handle Capacity logic (if you added the seat limit feature)
    const capInput = document.getElementById("routeCapacity");
    if(capInput) {
        capInput.value = route.capacity || 24;
    }

    window.editingRouteId = routeId; // This is the _id now

    const submitBtn = document.querySelector("#createRouteForm button[type='submit']");
    submitBtn.innerHTML = '<i class="fas fa-sync-alt"></i> Update Route';
    submitBtn.style.background = "#ffa000"; 

    document.getElementById("createRouteForm").scrollIntoView({ behavior: "smooth" });
}

// ==============================
// ADMIN PROFILE (LOAD + SAVE)
// ==============================

// Load admin profile
async function loadAdminProfile() {
  const userId = "ADMIN01";
  const role = localStorage.getItem("userRole");

  if (role !== "Admin" || !userId) return;

  try {
    const data = await fetchJSON(`/api/admin/profile/${userId}`);
    document.getElementById("adminId").value = "ADMIN01";
    document.getElementById("adminName").value = data.fullName;
    document.getElementById("adminPhone").value = data.phone;
    document.getElementById("adminEmail").value = data.email;
    document.getElementById("adminOffice").value = data.office;
    document.getElementById("adminEmergency").value = data.emergencyContact;

  } catch (err) {
    console.error("Failed to load admin profile");
  }
}

function initAdminProfile() {
  const btn = document.getElementById("editSaveBtn");
  const msg = document.getElementById("adminProfileMsg");

  if (!btn) return;

  const fields = ["adminName", "adminAge", "adminEmail", "adminPhone"];
  let isEditing = false;

  btn.addEventListener("click", async () => {

    // ============================
    // 1. EDIT MODE (Enable Inputs)
    // ============================
    if (!isEditing) {
      fields.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.disabled = false;
          el.style.backgroundColor = "#fff";
          el.style.borderColor = "#3450a1";
        }
      });

      // Change button text to "Save"
      btn.innerHTML = '<i class="fas fa-save"></i> Save Changes';
      isEditing = true;
      return;
    }

    // ============================
    // 2. SAVE MODE (Submit Data)
    // ============================
    
    // Grab the value first for validation
    const phoneInput = document.getElementById("adminPhone").value.trim();
    const emailInput = document.getElementById("adminEmail").value.trim();

    // 1. Email Regex: Requires something@something.extension
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // 2. Phone Regex: Allows + symbol, dashes, and 7-15 digits
    const phoneRegex = /^\+?[0-9\s\-]{7,15}$/;

    // --- VALIDATION CHECK ---
    if (!emailRegex.test(emailInput)) {
        msg.style.color = "red";
        msg.textContent = "Please enter a valid email address.";
        return; // Stop the save
    }

    if (!phoneRegex.test(phoneInput)) {
        msg.style.color = "red";
        msg.textContent = "Invalid phone number. Use 7-15 digits.";
        return; // Stop the save
    }

    const nameValue = document.getElementById("adminName").value.trim();
    if (!isValidName(nameValue)) {
        if (msg) {
            msg.style.color = "red";
            msg.textContent = "Name must be 1-50 letters only.";
        }
        return;
    }

    const ageValue = document.getElementById("adminAge").value ?? "";
    const age = parseAgeValue(ageValue);
    if (age !== null && !isValidAge(age)) {
        if (msg) {
            msg.style.color = "red";
            msg.textContent = "Age must be a number between 0 and 100.";
        }
        return;
    }
    // --- VALIDATION END ---

    try {
      const userId = localStorage.getItem("userId");

      const payload = {
        fullName: nameValue,
        age: age === null || Number.isNaN(age) ? null : age,
        email: document.getElementById("adminEmail").value.trim(),
        phone: phoneInput
      };

      // Disable button while saving to prevent double clicks
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

      // Send to backend
      await fetchJSON(`/api/admin/profile/${userId}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });

      // Disable fields again
      fields.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.disabled = true;
          el.style.backgroundColor = ""; // Reset style
          el.style.borderColor = "";
        }
      });

      // Reset button text
      btn.innerHTML = '<i class="fas fa-edit"></i> Edit Profile';
      btn.disabled = false;
      isEditing = false;

      // ==============================
      // 3. SUCCESS POPUP LOGIC
      // ==============================
      const popup = document.getElementById('saveSuccessPopup');
      
      if (popup) {
          // Show Popup
          popup.classList.remove('hidden');
          void popup.offsetWidth; // Force animation reset
          popup.classList.add('show');

          // Close Function
          const closePopup = () => {
              popup.classList.remove('show');
              // Wait 0.3s for fade-out animation before hiding
              setTimeout(() => {
                  popup.classList.add('hidden');
              }, 300);
          };

          // Attach Close Event to OK Button
          const closeBtn = document.getElementById('closePopupBtn');
          if (closeBtn) closeBtn.onclick = closePopup;

          // Auto-close after 3 seconds
          setTimeout(closePopup, 3000);
      } 
      
      // Clear any old error messages
      if (msg) msg.textContent = "";

    } catch (err) {
      console.error("SAVE ERROR:", err);
      // Show error in the text space if popup fails or API fails
      if (msg) {
          msg.style.color = "red";
          msg.textContent = err.message;
      }
      
      // Reset button if error occurred
      btn.innerHTML = '<i class="fas fa-save"></i> Save Changes';
      btn.disabled = false;
    }
  });
}

function initAdminCreateUserForm() {
  const form = document.getElementById("createUserForm");
  const msg = document.getElementById("createUserMessage");

  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("createName").value.trim();
    const userId = document.getElementById("createUserId").value.trim();
    const password = document.getElementById("createPassword").value.trim();
    const role = document.getElementById("createRole").value;

    if (msg) msg.textContent = "";

    if (!name || !userId || !password || !role) {
      if (msg) {
        msg.textContent = "Please fill in all fields.";
        msg.style.color = "red";
      }
      return;
    }

    if (!isValidName(name)) {
      if (msg) {
        msg.textContent = "Name must be 1-50 letters only.";
        msg.style.color = "red";
      }
      return;
    }

    try {
      // Show loading state on button
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalBtnText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';

      const res = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, userId, password, role })
      });

      const data = await res.json();

      // Reset button state
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;

      if (!res.ok || !data.success) {
        if (msg) {
          msg.textContent = data.message || "Failed to create user.";
          msg.style.color = "red";
        }
        return;
      }

      // === SUCCESS POPUP LOGIC (Using the nice Profile Popup) ===
      const popup = document.getElementById('saveSuccessPopup');
      const popupMsgText = document.getElementById('popupMessage'); // Get the <p> tag

      if (popup && popupMsgText) {
          // 1. Change the text dynamically
          popupMsgText.textContent = `${role} account for "${name}" has been created successfully.`;

          // 2. Show the popup with animation
          popup.classList.remove('hidden');
          void popup.offsetWidth; // Force reflow for animation
          popup.classList.add('show');

          // 3. Define close function
          const closePopup = () => {
              popup.classList.remove('show');
              // Wait for fade-out animation (300ms matches CSS)
              setTimeout(() => {
                  popup.classList.add('hidden');
                  // Optional: Reset text back for profile page safety
                  popupMsgText.textContent = "Operation completed successfully.";
              }, 300);
          };

          // 4. Handle OK button click (Clone to avoid duplicate listeners)
          const oldBtn = document.getElementById('closePopupBtn');
          if(oldBtn) {
              const newBtn = oldBtn.cloneNode(true);
              oldBtn.parentNode.replaceChild(newBtn, oldBtn);
              newBtn.addEventListener('click', closePopup);
          }

          // 5. Auto-close after 3 seconds
          setTimeout(closePopup, 3000);

      } else {
          // Fallback if HTML is missing
          alert(`User ${name} Created Successfully!`);
      }

      form.reset();
      if (msg) msg.textContent = "";

      // Refresh Manage Users list if the function exists
      if (typeof loadUserManagement === 'function') {
          loadUserManagement();
      }

    } catch (err) {
      console.error(err);
      // Reset button state on error
      const submitBtn = form.querySelector('button[type="submit"]');
      if(submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<i class="fas fa-plus-circle"></i> Create User Account';
      }
      
      if (msg) {
        msg.textContent = "Server error: " + err.message;
        msg.style.color = "red";
      }
    }
  });
}
function initBulkDeleteRoutes() {
  const deleteBtn = document.getElementById("deleteSelectedBtn");
  if (!deleteBtn) return;

  // Use .onclick to overwrite any old listeners and prevent double-firing
  deleteBtn.onclick = async () => {
    const checked = document.querySelectorAll(".routeCheckbox:checked");
    
    // Rule: Must have 2 or more selected
    if (checked.length < 2) return; 

    if (!confirm(`Are you sure you want to delete these ${checked.length} routes?`)) return;

    try {
      deleteBtn.disabled = true;
      deleteBtn.textContent = "⌛ Deleting...";

      // Delete each route one by one
      for (const cb of checked) {
        await fetchJSON(`/api/routes/${cb.value}`, { method: "DELETE" });
      }

      showSuccessModal("Deleted ✅", `${checked.length} routes removed successfully.`);
      
      // Reset UI state
      const selectAll = document.getElementById("selectAllRoutes");
      if (selectAll) selectAll.checked = false;
      
      // Refresh the table and the dashboard stats
      await loadRoutes();
      if (typeof loadCoordinatorDashboard === "function") loadCoordinatorDashboard();

    } catch (err) {
      alert("Bulk delete failed: " + err.message);
    } finally {
      deleteBtn.disabled = false;
      deleteBtn.textContent = "Delete Selected";
      deleteBtn.style.display = "none"; // Hide after deletion
    }
  };
}

function initAdminTabs() {
  const links = document.querySelectorAll("nav a[data-section]");
  if (!links.length) return;

  links.forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();

      const target = link.dataset.section;

      // hide all sections
      document.querySelectorAll(".admin-section").forEach(sec => {
        sec.classList.add("hidden");
      });

      // show selected section
      const el = document.getElementById(target);
      if (el) el.classList.remove("hidden");

      // ✅ ONLY load routes when admin opens routes tab
      if (target === "routes") {
        loadRoutes();
      }

      if (target === "manageUsers") {
        loadUserManagement();
      }
    });
  });
}

// ==============================
// ADMIN – USER MANAGEMENT (UPDATED)
// ==============================
async function loadUserManagement() {
  const studentsBody = document.getElementById("studentsBody");
  const driversBody = document.getElementById("driversBody");
  const coordinatorsBody = document.getElementById("coordinatorsBody");

  if (!studentsBody || !driversBody || !coordinatorsBody) return;

  // Clear existing content but keep empty row
  studentsBody.innerHTML = '<tr class="empty-row"><td colspan="3" class="text-center">Loading...</td></tr>';
  driversBody.innerHTML = '<tr class="empty-row"><td colspan="3" class="text-center">Loading...</td></tr>';
  coordinatorsBody.innerHTML = '<tr class="empty-row"><td colspan="3" class="text-center">Loading...</td></tr>';

  try {
    const users = await fetchJSON("/api/admin/users");
    
    // Separate users by role
    const students = users.filter(u => u.role === "Student");
    const drivers = users.filter(u => u.role === "Driver");
    const coordinators = users.filter(u => u.role === "Coordinator");
    
    // Update counts
    document.getElementById("studentCount").textContent = `${students.length} users`;
    document.getElementById("driverCount").textContent = `${drivers.length} users`;
    document.getElementById("coordinatorCount").textContent = `${coordinators.length} users`;
    
    // Render Students
    studentsBody.innerHTML = "";
    if (students.length === 0) {
      studentsBody.innerHTML = '<tr class="empty-row"><td colspan="3" class="text-center">No students found</td></tr>';
    } else {
      students.forEach(u => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><span class="user-id">${u.userId}</span></td>
          <td><span class="user-name">${u.fullName}</span></td>
          <td class="text-center">
            <span class="status-badge active">Active</span>
          </td>`;
        studentsBody.appendChild(tr);
      });
    }
    
    // Render Drivers
    driversBody.innerHTML = "";
    if (drivers.length === 0) {
      driversBody.innerHTML = '<tr class="empty-row"><td colspan="3" class="text-center">No drivers found</td></tr>';
    } else {
      drivers.forEach(u => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><span class="user-id">${u.userId}</span></td>
          <td><span class="user-name">${u.fullName}</span></td>
          <td class="text-center">
            <button class="btn-edit" onclick="editUser('${u.userId}')">
              <i class="fas fa-edit"></i> Edit
            </button>
          </td>`;
        driversBody.appendChild(tr);
      });
    }
    
    // Render Coordinators
    coordinatorsBody.innerHTML = "";
    if (coordinators.length === 0) {
      coordinatorsBody.innerHTML = '<tr class="empty-row"><td colspan="3" class="text-center">No coordinators found</td></tr>';
    } else {
      coordinators.forEach(u => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><span class="user-id">${u.userId}</span></td>
          <td><span class="user-name">${u.fullName}</span></td>
          <td class="text-center">
            <button class="btn-edit" onclick="editUser('${u.userId}')">
              <i class="fas fa-edit"></i> Edit
            </button>
          </td>`;
        coordinatorsBody.appendChild(tr);
      });
    }
    
  } catch (err) {
    console.error("Failed to load users:", err.message);
    studentsBody.innerHTML = '<tr class="empty-row"><td colspan="3" class="text-center">Error loading users</td></tr>';
    driversBody.innerHTML = '<tr class="empty-row"><td colspan="3" class="text-center">Error loading users</td></tr>';
    coordinatorsBody.innerHTML = '<tr class="empty-row"><td colspan="3" class="text-center">Error loading users</td></tr>';
  }
}

// ==============================
// EDIT USER FUNCTION
// ==============================
function editUser(userId) {
  // Redirect to edit page with user ID as parameter
  window.location.href = `admin-edit-user.html?id=${userId}`;
}

// ==============================
// SEARCH USERS FUNCTION
// ==============================
function searchUsers() {
  const searchTerm = document.getElementById("userSearch").value.toLowerCase();
  const tables = document.querySelectorAll("#manageUsers tbody");
  
  tables.forEach(table => {
    const rows = table.querySelectorAll("tr:not(.empty-row)");
    let hasVisibleRows = false;
    
    rows.forEach(row => {
      const userId = row.querySelector(".user-id")?.textContent.toLowerCase() || "";
      const userName = row.querySelector(".user-name")?.textContent.toLowerCase() || "";
      const rowText = userId + " " + userName;
      
      if (rowText.includes(searchTerm)) {
        row.style.display = "";
        hasVisibleRows = true;
      } else {
        row.style.display = "none";
      }
    });
    
    // Show/hide empty message
    const emptyRow = table.querySelector(".empty-row");
    if (emptyRow) {
      emptyRow.style.display = hasVisibleRows ? "none" : "";
    }
  });
}





// ==============================
// ADMIN – EDIT USER PAGE
// ==============================
function initEditUserPage() {
  const form = document.getElementById("editUserForm");
  if (!form) return;

  const params = new URLSearchParams(window.location.search);
  const userId = params.get("id");

  const userIdInput = document.getElementById("editUserId");
  const nameInput = document.getElementById("editFullName");
  const roleSelect = document.getElementById("editRole");
  const passwordInput = document.getElementById("editPassword");
  const msg = document.getElementById("editUserMsg");

  // LOAD USER DETAILS
  fetchJSON(`/api/admin/users/${userId}`)
    .then(user => {
      userIdInput.value = user.userId;
      nameInput.value = user.fullName;
      roleSelect.value = user.role;
    })
    .catch(() => {
      if(msg) {
          msg.style.color = "red";
          msg.textContent = "Failed to load user.";
      }
    });

  // === HELPER: SHOW NICE POPUP ===
  const showNicePopup = (title, message, callback) => {
      const popup = document.getElementById('saveSuccessPopup');
      const titleEl = document.getElementById('popupTitle');
      const msgEl = document.getElementById('popupMessage');
      const closeBtn = document.getElementById('closePopupBtn');

      if (!popup) return;

      if(titleEl) titleEl.textContent = title;
      if(msgEl) msgEl.textContent = message;

      popup.classList.remove('hidden');
      void popup.offsetWidth; // Force animation reset
      popup.classList.add('show');

      const closePopup = () => {
          popup.classList.remove('show');
          setTimeout(() => {
              popup.classList.add('hidden');
              if (callback) callback();
          }, 300);
      };

      if(closeBtn) closeBtn.onclick = closePopup;
      
      // Auto-close only if there is no callback (redirection)
      if (!callback) setTimeout(closePopup, 3000);
  };

  // SAVE CHANGES
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if(msg) msg.textContent = "";

    const nameValue = nameInput.value.trim();
    if (!isValidName(nameValue)) {
      if (msg) {
        msg.style.color = "red";
        msg.textContent = "Name must be 1-50 letters only.";
      }
      return;
    }

    const payload = {
      fullName: nameValue,
      role: roleSelect.value
    };

    if (passwordInput.value.trim()) {
      payload.password = passwordInput.value.trim();
    }

    try {
      await fetchJSON(`/api/admin/users/${userId}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });

      // USE THE NEW NICE POPUP
      showNicePopup("User Updated!", "User credentials and role have been updated successfully.");
      
    } catch (err) {
      if(msg) {
          msg.style.color = "red";
          msg.textContent = err.message;
      }
    }
  });

  // DELETE USER LOGIC
  const deleteBtn = document.getElementById("deleteUserBtn");
  const confirmModal = document.getElementById("confirmModal");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
  const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");

  if (deleteBtn) {
    deleteBtn.addEventListener("click", (e) => {
      e.preventDefault(); // Prevent form submission
      confirmModal.classList.remove("hidden");
    });

    cancelDeleteBtn.addEventListener("click", (e) => {
        e.preventDefault();
        confirmModal.classList.add("hidden");
    });

    confirmDeleteBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      try {
        await fetchJSON(`/api/admin/users/${userId}`, { method: "DELETE" });
        confirmModal.classList.add("hidden");
        
        // Show Nice Popup and Redirect
        showNicePopup("User Deleted", "The user has been removed from the system.", () => {
            window.location.href = "admin.html#manageUsers";
        });

      } catch (err) {
        confirmModal.classList.add("hidden");
        alert("Failed to delete user: " + err.message);
      }
    });
  }
}


document.addEventListener("DOMContentLoaded", () => {

    initLogout();
 if (PAGE === "coordinator") {
  loadDriversForCoordinator();
  initCreateRouteForm();
  loadCoordinatorDashboard();
  loadCoordinatorIncidents();
  initBulkDeleteRoutes();

  loadCoordinatorTrackingTable();
  setInterval(loadCoordinatorTrackingTable, 5000);
}


 if (PAGE === "admin") {
  
  initAdminTabs();
  loadAdminDashboard();
  initAdminCreateUserForm();
  initBulkDeleteRoutes();
  loadAdminProfile();     
  initAdminProfile();
}


  if (PAGE === "driver") {
    loadDriverRoute();
    loadCurrentStatus();
    initIncidentReporting();
    initNextTripSystem();
    initDriverTabs();
    loadDriverProfile();
   initDriverProfile();
    
  }

  if (PAGE === "student") {
    initBookingForm();
    loadMyBookings();
   
    initStudentTabs();
    loadStudentSchedule(); // This fills the Home page table
        loadBookingSchedule();
    initStudentProfile();
    loadStudentProfile();
  }
});


// ==============================
// DRIVER: UPDATE ROUTE STATUS
// ==============================

async function updateStatus(newStatus) {
    const user = getLoggedUser();
    if (!user || user.role !== 'Driver') return;
    
    // 1. Get ALL routes
    let routes = [];
    try {
        const data = await fetchJSON(`/api/driver/my-route/${user.userId}`);
        routes = Array.isArray(data) ? data : [data];
    } catch (err) {
        console.error(err);
        alert('Failed to connect to server');
        return;
    }

    if (routes.length === 0) {
        alert('No route assigned to you.');
        return;
    }

    // 2. Identify WHICH route to update
    // Priority: Saved ID -> First "Started" route -> First "Scheduled" route -> Just the first route
    let savedId = localStorage.getItem('activeDriverRouteId');
    let targetRoute = routes.find(r => r.routeId === savedId) 
                   || routes.find(r => r.currentStatus === 'Journey Started' || r.currentStatus === 'On-going')
                   || routes[0];

    const routeId = targetRoute.routeId;

    // Confirmation Checks
    if (newStatus === 'Cancelled' && !confirm('Are you sure you want to cancel this journey?')) return;
    if (newStatus === 'Completed' && !confirm('Complete this journey?')) return;
    
    try {
        document.getElementById('statusMessage').textContent = 'Updating...';

        await fetchJSON(`/api/driver/update-status/${routeId}`, {
            method: 'PUT',
            body: JSON.stringify({ status: newStatus })
        });
        
        // Success Feedback
        showSuccessModal("Status Updated ✅", `Journey status changed to: ${newStatus}`);
        
        // Refresh UI
        loadCurrentStatus(); // Reload status display
        loadDriverRoute();   // Reload the card list to show new status tags

        if (newStatus === 'Completed' || newStatus === 'Cancelled') {
             localStorage.removeItem('activeDriverRouteId'); // Clear selection
             setTimeout(showNextTripSection, 2000);
        }
        
    } catch (err) {
        alert('Failed to update status: ' + err.message);
    }
}
// ==============================
// 1. LOAD STATUS & POPULATE DROPDOWN
// ==============================
// ==============================
// 1. LOAD STATUS & POPULATE DROPDOWN
// ==============================
async function loadCurrentStatus() {
    const user = getLoggedUser();
    if (!user || user.role !== 'Driver') return;

    const selectEl = document.getElementById('journeyRouteSelect');
    const container = document.getElementById('activeJourneyContainer');

    // Safety check: if elements don't exist, stop (we might be on another page)
    if (!selectEl || !container) return;

    try {
        // Fetch ALL routes assigned to this driver
        const routes = await fetchJSON(`/api/driver/my-route/${user.userId}`);
        const routeList = Array.isArray(routes) ? routes : (routes ? [routes] : []);

        // Clear existing options
        selectEl.innerHTML = '<option value="">-- Select Active Journey --</option>';
        
        // If no routes, show message
        if (routeList.length === 0) {
            selectEl.innerHTML = '<option value="">No routes assigned</option>';
            container.classList.add('hidden');
            return;
        }

        // Populate Dropdown (CLEAN TEXT VERSION)
        routeList.forEach(r => {
            const opt = document.createElement('option');
            opt.value = r.routeId;
            // Display only ID and Destination (No status text like [Scheduled])
            opt.textContent = `${r.routeId} (${r.from} -> ${r.to})`;
            selectEl.appendChild(opt);
        });

        // Smart Auto-Select Logic:
        // 1. Check if we have a saved ID in memory
        let activeId = localStorage.getItem('activeDriverRouteId');
        
        // 2. If saved ID is gone (completed/deleted), clear it
        if (activeId && !routeList.find(r => r.routeId === activeId)) {
            activeId = null;
        }

        // 3. If no selection, auto-select the first "Started" or "Ongoing" route
        if (!activeId) {
            const activeRoute = routeList.find(r => 
                r.currentStatus === 'Journey Started' || 
                r.currentStatus === 'On-going' || 
                r.currentStatus === 'Delayed'
            );
            if(activeRoute) activeId = activeRoute.routeId;
        }

        // 4. Apply Selection
        if (activeId) {
            selectEl.value = activeId;
            handleRouteSelection(); // Trigger the card display
        } else {
            container.classList.add('hidden'); // Hide card if nothing selected
        }

    } catch (err) {
        console.error('Load Error:', err);
    }
}
// Function to handle student incident reporting
async function initStudentIncidentReporting() {
    const form = document.getElementById('studentIncidentForm');
    const severityBtns = document.querySelectorAll('.severity-btn');
    const severityInput = document.getElementById('incidentSeverity');
    const routeSelect = document.getElementById('incidentRoute');

    if (!form) return;

    // 1. Populate Routes for students (from active routes)
    try {
        const routes = await fetchJSON("/api/routes");
        routeSelect.innerHTML = '<option value="">-- Select Affected Route --</option>';
        routes.forEach(r => {
            const opt = document.createElement('option');
            opt.value = r.routeId || r.id || r._id;
            opt.textContent = `${r.routeId || r.id || r._id} (${r.from} → ${r.to})`;
            routeSelect.appendChild(opt);
        });
    } catch (err) {
        console.error("Failed to load routes for reporting", err);
    }

    // 2. Severity Button Toggle Logic
    severityBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            severityBtns.forEach(b => {
                b.classList.remove('active');
                b.style.background = "white";
                b.style.color = "#333";
                b.style.borderColor = "#e2e8f0";
            });
            this.classList.add('active');
            this.style.background = "#3450a1";
            this.style.color = "white";
            this.style.borderColor = "#3450a1";
            severityInput.value = this.dataset.severity;
        });
    });

    // 3. Form Submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = document.getElementById('incidentMsg');
        const user = getLoggedUser();
        if (!user || user.role !== "Student") {
            if (msg) {
                msg.style.color = "red";
                msg.textContent = "Please login as a student to submit a report.";
            }
            return;
        }

        const routeId = document.getElementById('incidentRoute').value;
        const type = document.getElementById('incidentType').value;
        const severity = severityInput.value;
        const description = document.getElementById('incidentDescription').value.trim();

        if (!routeId || !type || !severity || !description) {
            if (msg) {
                msg.style.color = "red";
                msg.textContent = "Please fill in all fields before submitting.";
            }
            return;
        }

        const payload = {
            driverId: user.userId,
            reporterId: user.userId,
            reporterRole: "Student",
            routeId,
            type,
            severity,
            description,
            reportedAt: new Date().toISOString()
        };

        try {
            await fetchJSON("/api/incidents/report", {
                method: "POST",
                body: JSON.stringify(payload)
            });
            if (msg) {
                msg.style.color = "#0a7b28";
                msg.textContent = "Report submitted successfully. The coordinator has been notified.";
            }
            showSuccessModal("Report Submitted ✅", "The coordinator has been notified of the incident.");
            form.reset();
            // Reset severity buttons to default
            document.querySelector('.severity-btn.medium').click();
        } catch (err) {
            if (msg) {
                msg.style.color = "red";
                msg.textContent = "Error: " + err.message;
            }
        }
    });
}

// ==============================
// 2. HANDLE SELECTION CHANGE
// ==============================
async function handleRouteSelection() {
    const routeId = document.getElementById('journeyRouteSelect').value;
    const container = document.getElementById('activeJourneyContainer');
    const user = getLoggedUser();

    if (!routeId) {
        container.classList.add('hidden');
        localStorage.removeItem('activeDriverRouteId');
        return;
    }

    // Save selection so it remembers when you refresh
    localStorage.setItem('activeDriverRouteId', routeId);
    container.classList.remove('hidden');

    try {
        // Re-fetch to ensure we have the full object data
        const routes = await fetchJSON(`/api/driver/my-route/${user.userId}`);
        const routeList = Array.isArray(routes) ? routes : [routes];
        const route = routeList.find(r => r.routeId === routeId);

        if (route) {
            renderJourneyCard(route, user.userId);
        }
    } catch (err) {
        console.error(err);
    }
}

// 3. RENDER THE TICKET & TIMELINE
function renderJourneyCard(route, driverId) {
    // Fill Text Details
    document.getElementById('controlRouteId').textContent = route.routeId;
    document.getElementById('controlRouteFrom').textContent = route.from;
    document.getElementById('controlRouteTo').textContent = route.to;
    document.getElementById('controlRouteTime').innerHTML = `<i class="far fa-clock"></i> ${route.departure}`;
    document.getElementById('controlDriverId').innerHTML = `<i class="far fa-id-badge"></i> ${driverId}`;

    // Status & Timeline
    const status = route.currentStatus || "Scheduled";
    document.getElementById('currentStatusDisplay').textContent = `STATUS: ${status.toUpperCase()}`;
    
    // Update Visuals
    updateTimelineVisuals(status);
    updateButtonStates(status);
}

// ==============================
// 3. RENDER THE UI
// ==============================
function renderJourneyControl(route, driverId) {
    // Fill Card info
    document.getElementById('controlRouteId').textContent = route.routeId;
    document.getElementById('controlRouteFrom').textContent = route.from;
    document.getElementById('controlRouteTo').textContent = route.to;
    document.getElementById('controlRouteTime').innerHTML = `<i class="far fa-clock"></i> ${route.departure}`;
    document.getElementById('controlDriverId').innerHTML = `<i class="far fa-id-badge"></i> ${driverId}`;

    // Status Handling (Strict check)
    // If DB says null, we say "Scheduled". We NEVER default to "Completed".
    const status = route.currentStatus || "Scheduled";
    
    document.getElementById('currentStatusDisplay').textContent = `STATUS: ${status.toUpperCase()}`;
    
    // Update Timeline and Buttons
    updateTimelineVisuals(status);
    updateButtonStates(status);
}

// ==============================
// 4. BUTTON CLICK HANDLER
// ==============================
async function handleUpdateStatus(newStatus) {
    const routeId = document.getElementById('journeyRouteSelect').value;
    const msg = document.getElementById('statusMessage');

    if (!routeId) {
        alert("Please select a route first.");
        return;
    }

    if (newStatus === 'Cancelled' && !confirm('Are you sure you want to cancel?')) return;
    if (newStatus === 'Completed' && !confirm('Complete this journey?')) return;

    try {
        msg.textContent = "Updating status...";
        msg.style.color = "#666";

        await fetchJSON(`/api/driver/update-status/${routeId}`, {
            method: 'PUT',
            body: JSON.stringify({ status: newStatus })
        });

        // Show success and reload
        showSuccessModal("Status Updated", `Route is now ${newStatus}`);
        loadCurrentStatus(); // Refresh dropdown label and timeline

    } catch (err) {
        msg.textContent = "Error: " + err.message;
        msg.style.color = "red";
    }
}

// ==============================
// 5. HELPER: TIMELINE VISUALS
// ==============================
function updateTimelineVisuals(status) {
    const s = status ? status.toLowerCase() : 'scheduled';
    let level = 0; // 0=Scheduled, 1=Started, 2=Ongoing, 3=Done

    if (s.includes('started')) level = 1;
    if (s.includes('on-going')) level = 2;
    if (s.includes('completed')) level = 3;

    // Line Width
    const widths = ['0%', '35%', '68%', '100%'];
    const line = document.getElementById('progressLine');
    if(line) line.style.width = widths[level];

    // Dots
    const ids = ['step-scheduled', 'step-started', 'step-ongoing', 'step-completed'];
    ids.forEach((id, idx) => {
        const step = document.getElementById(id);
        if(!step) return;
        const circle = step.querySelector('.step-circle');

        step.classList.remove('active');
        circle.textContent = idx + 1; // reset number

        if (idx <= level) {
            step.classList.add('active'); // Green Glow
            if (idx < level || level === 3) {
                circle.innerHTML = '<i class="fas fa-check"></i>'; // Checkmark
            }
        }
    });
}

// ==============================
// 6. HELPER: BUTTON STATES
// ==============================
function updateButtonStates(status) {
    const btns = document.querySelectorAll('.btn-action');
    btns.forEach(b => b.disabled = false); // Reset all

    if (status === 'Journey Started') {
        document.querySelector('.btn-start').disabled = true;
    } 
    else if (status === 'On-going') {
        document.querySelector('.btn-start').disabled = true;
        document.querySelector('.btn-ongoing').disabled = true;
    }
    else if (status === 'Completed' || status === 'Cancelled') {
        btns.forEach(b => b.disabled = true); // Disable all
    }
}
// ==============================
// INITIALIZE DRIVER DASHBOARD
// ==============================
function initDriverDashboard() {
    const role = localStorage.getItem('userRole');
    if (role !== 'Driver') return;
    
    // Load initial data
    loadDriverRoute();
    loadCurrentStatus();
    
    // Auto-refresh status every 30 seconds
    setInterval(loadCurrentStatus, 30000);
}

// ==============================
// DRIVER STATUS STATE MANAGEMENT
// ==============================
let currentRouteStatus = 'Scheduled';

// Update button states based on current status
function updateButtonStates() {
    const buttons = document.querySelectorAll('.action-btn');
    const status = currentRouteStatus;
    
    buttons.forEach(btn => {
        const btnStatus = btn.dataset.status;
        
        // Enable/disable logic
        if (status === 'Scheduled') {
            btn.disabled = false;
        } 
        else if (status === 'Journey Started') {
            btn.disabled = (btnStatus === 'Journey Started');
        }
        else if (status === 'On-going') {
            btn.disabled = (btnStatus === 'Journey Started' || btnStatus === 'On-going');
        }
        else if (status === 'Delayed') {
            btn.disabled = (btnStatus === 'Journey Started' || btnStatus === 'On-going');
        }
        else if (status === 'Cancelled') {
            btn.disabled = true;
            document.getElementById('nextRouteBtn').disabled = false;
        }
        else if (status === 'Completed') {
            btn.disabled = true;
            document.getElementById('nextRouteBtn').disabled = false;
        }
    });
    
    // Update visual theme
    updateStatusTheme(status);
    updateTimeline(status);
}


// Update visual theme based on status
function updateStatusTheme(status) {
    const container = document.getElementById('status-control');
    const statusText = document.getElementById('currentStatusText');
    const statusDot = document.getElementById('statusDot');
    
    // Remove all status classes
    container.className = container.className.replace(/status-\w+/g, '');
    
    // Add current status class
    container.classList.add(`status-${status.toLowerCase().replace(' ', '-')}`);
    
    // Update status text
    statusText.textContent = status;
    
    // Update dot color
    statusDot.className = 'status-dot';
    if (status === 'Journey Started' || status === 'On-going') {
        statusDot.classList.add('active');
    } else if (status === 'Delayed') {
        statusDot.classList.add('delayed');
    } else if (status === 'Cancelled') {
        statusDot.classList.add('cancelled');
    } else if (status === 'Completed') {
        statusDot.classList.add('completed');
    }
}

// Update timeline visualization
function updateTimeline(status) {
    const steps = document.querySelectorAll('.timeline-step');
    steps.forEach(step => step.classList.remove('active', 'completed'));
    
    switch(status) {
        case 'Scheduled':
            steps[0].classList.add('active');
            break;
        case 'Journey Started':
            steps[0].classList.add('completed');
            steps[1].classList.add('active');
            break;
        case 'On-going':
            steps[0].classList.add('completed');
            steps[1].classList.add('completed');
            steps[2].classList.add('active');
            break;
        case 'Completed':
            steps.forEach(step => step.classList.add('completed'));
            steps[3].classList.add('active');
            break;
    }
}

// Enhanced status update with confirmation
async function updateStatus(newStatus) {
    const user = getLoggedUser();
    if (!user || user.role !== 'Driver') return;
    
    // Get driver's assigned route
    let routeId;
    try {
        const route = await fetchJSON(`/api/driver/my-route/${user.userId}`);
        if (!route) {
            alert('No route assigned to you');
            return;
        }
        routeId = route.routeId;
    } catch (err) {
        alert('Failed to get your assigned route');
        return;
    }
    
    // Confirmation messages
    const confirmMessages = {
        'Journey Started': 'Start the journey? This will record the start time.',
        'On-going': 'Mark as ongoing?',
        'Delayed': 'Report delay? Students will be notified.',
        'Cancelled': '⚠️ CANCEL THE ENTIRE JOURNEY? This cannot be undone! All students will be notified and bookings will be cancelled.',
        'Completed': '✅ Complete the journey? This will record the completion time.'
    };
    
    if (!confirm(confirmMessages[newStatus] || `Update status to "${newStatus}"?`)) {
        return;
    }
    
    try {
        document.getElementById('statusMessage').textContent = 'Updating...';
        document.getElementById('statusMessage').style.color = '#666';
        
        const result = await fetchJSON(`/api/driver/update-status/${routeId}`, {
            method: 'PUT',
            body: JSON.stringify({ status: newStatus })
        });
        
        // Update local state
        currentRouteStatus = newStatus;
        
        // Show success message
        document.getElementById('statusMessage').textContent = result.message;
        document.getElementById('statusMessage').style.color = '#0a7b28';
        
        // Update UI
        updateButtonStates();
        loadCurrentStatus();
        
        // If cancelled or completed, show special message
        if (newStatus === 'Cancelled') {
            document.getElementById('statusMessage').innerHTML = 
                '<strong style="color:#dc3545">Journey Cancelled!</strong><br>Use "Next Route" button when assigned a new route.';
        } else if (newStatus === 'Completed') {
            document.getElementById('statusMessage').innerHTML = 
                '<strong style="color:#9C27B0">Journey Completed!</strong><br>Well done! Use "Next Route" button for next assignment.';
        }
        
    } catch (err) {
        document.getElementById('statusMessage').textContent = 'Failed to update: ' + err.message;
        document.getElementById('statusMessage').style.color = '#dc3545';
    }
}

// ==============================
// INCIDENT REPORTING SYSTEM (FIXED)
// ==============================

let currentIncidentSeverity = 'Medium';

async function initIncidentReporting() {
    console.log('🚀 Initializing incident reporting...');
    
    const form = document.getElementById('incidentForm');
    if (!form) return;
    
    // 1. LOAD ROUTES INTO DROPDOWN (This was missing!)
    await loadDriverRoutesForIncident();
    
    // 2. SETUP SEVERITY BUTTONS (Fixed Click Logic)
    initSeverityButtons();
    
    // 3. SETUP FORM SUBMIT
    form.addEventListener('submit', handleIncidentSubmission);
}

// ✅ NEW FUNCTION: This fills the dropdown
async function loadDriverRoutesForIncident() {
    const user = getLoggedUser();
    const selectEl = document.getElementById('incidentRoute');
    
    if (!user || !selectEl) return;

    try {
        // Fetch driver's routes
        const routes = await fetchJSON(`/api/driver/my-route/${user.userId}`);
        const routeList = Array.isArray(routes) ? routes : (routes ? [routes] : []);

        // Clear and Default Option
        selectEl.innerHTML = '<option value="">-- Select Affected Route --</option>';

        if (routeList.length === 0) {
            const opt = document.createElement('option');
            opt.textContent = "No active routes found";
            selectEl.appendChild(opt);
            return;
        }

        // Fill Dropdown
        routeList.forEach(r => {
            const opt = document.createElement('option');
            opt.value = r.routeId;
            // Show meaningful text: ID + Destination
            opt.textContent = `${r.routeId} (${r.to})`;
            selectEl.appendChild(opt);
        });

    } catch (err) {
        console.error("Failed to load routes for dropdown:", err);
    }
}
async function loadCoordinatorTrackingTable() {
  const tbody = document.getElementById("shuttleTrackingBody");
  if (!tbody) return;

  try {
    const routes = await fetchJSON("/api/routes");

    // show only assigned routes
    const active = routes.filter(r => r.driverAssigned || r.driver);

    if (active.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center;color:#64748b;padding:30px;">
            No active shuttles
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = active.map(r => `
      <tr>
        <td><strong>${r.routeId || r.id || r._id}</strong></td>
        <td>${r.from} → ${r.to}</td>
        <td>${resolveDriverName(r.driverAssigned || r.driver)}</td>
        <td>${r.departure}</td>
        <td>
  <span style="
    padding: 6px 14px;
    border-radius: 20px;
    font-size: 0.8rem;
    font-weight: 700;
    background: #e0e7ff;
    color: #1e3a8a;
    display: inline-block;
    min-width: 100px;
    text-align: center;
  ">
    ${r.currentStatus || "Scheduled"}
  </span>
</td>

      </tr>
    `).join("");

  } catch (err) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" style="text-align:center;color:red;">
          Failed to load tracking
        </td>
      </tr>`;
  }
}


// ✅ FIXED SEVERITY BUTTONS
function initSeverityButtons() {
    const buttons = document.querySelectorAll('.severity-btn');
    
    buttons.forEach(btn => {
        // Remove old listeners to prevent duplicates
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);
        
        newBtn.addEventListener('click', function() {
            // 1. Visually update buttons
            document.querySelectorAll('.severity-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            // 2. Update hidden value
            const severityValue = this.getAttribute('data-severity');
            document.getElementById('incidentSeverity').value = severityValue;
            
            console.log("Severity set to:", severityValue); // Debug check
        });
    });
}

// ==============================
// STUDENT PROFILE LOGIC
// ==============================
let studentProfileInitialized = false;
let studentProfileHandlerBound = false;
let studentProfileIsEditing = false;
let activeShuttleClickBound = false;
let selectedTrackingRouteId = null;
let driverNameMap = null;

async function loadStudentProfile() {
    const user = getLoggedUser();
    if (!user || user.role !== "Student") return;

    try {
        const data = await fetchJSON(`/api/student/profile/${user.userId}`);

        const studentIdEl = document.getElementById("profileStudentId");
        const ageEl = document.getElementById("profileAge");
        const nameEl = document.getElementById("profileFullName");
        const emailEl = document.getElementById("profileEmail");
        const phoneEl = document.getElementById("profilePhone");

        if (studentIdEl) studentIdEl.value = data.userId || user.userId || "";
        if (ageEl) ageEl.value = data.age ?? "";
        if (nameEl) nameEl.value = data.fullName || "";
        if (emailEl) emailEl.value = data.email || "";
        if (phoneEl) phoneEl.value = data.phone || "";

        // Also sync booking form if present
        const bookingName = document.getElementById("studentName");
        const bookingId = document.getElementById("studentId");
        if (bookingName) bookingName.value = data.fullName || "";
        if (bookingId) bookingId.value = data.userId || user.userId || "";

    } catch (err) {
        console.error("Failed to load student profile:", err);
    }
}

function setStudentProfileEditable(isEditable) {
    const editableIds = ["profileAge", "profileFullName", "profileEmail", "profilePhone"];

    editableIds.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.disabled = !isEditable;
        if (isEditable) {
            el.style.backgroundColor = "#fff";
            el.style.borderColor = "#3450a1";
        } else {
            el.style.backgroundColor = "";
            el.style.borderColor = "";
        }
    });
}
async function handleStudentProfileEdit(btn) {
  const msg = document.getElementById("studentProfileMsg");
  if (msg) msg.textContent = "";

  if (!studentProfileIsEditing) {
    setStudentProfileEditable(true);
    btn.innerHTML = '<i class="fas fa-save"></i> Save Changes';
    studentProfileIsEditing = true;
    return;
  }

  const user = getLoggedUser();
  if (!user || user.role !== "Student") {
    if (msg) {
      msg.style.color = "red";
      msg.textContent = "Please login again.";
    }
    return;
  }

  // --- VALIDATION START ---
  const phoneInput = document.getElementById("profilePhone")?.value.trim();
  const phoneRegex = /^[0-9+\s-]+$/; // Only digits, +, space, -

  if (phoneInput && !phoneRegex.test(phoneInput)) {
    if (msg) {
      msg.style.color = "red";
      msg.textContent = "Invalid phone number. Use digits only.";
    }
    return; // Stop saving
  }

  const nameValue = document.getElementById("profileFullName")?.value.trim() ?? "";
  if (!isValidName(nameValue)) {
    if (msg) {
      msg.style.color = "red";
      msg.textContent = "Name must be 1-50 letters only.";
    }
    return;
  }

  const ageValue = document.getElementById("profileAge")?.value ?? "";
  const age = parseAgeValue(ageValue);
  if (age !== null && !isValidAge(age)) {
    if (msg) {
      msg.style.color = "red";
      msg.textContent = "Age must be a number between 0 and 100.";
    }
    return;
  }
  // --- VALIDATION END ---

  try {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

    const payload = {
      fullName: nameValue,
      email: document.getElementById("profileEmail")?.value.trim(),
      phone: phoneInput,
      age: age === null || Number.isNaN(age) ? null : age
    };

    await fetchJSON(`/api/student/profile/${user.userId}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    });

    setStudentProfileEditable(false);
    btn.innerHTML = '<i class="fas fa-edit"></i> Edit Profile';
    btn.disabled = false;
    studentProfileIsEditing = false;

    if (msg) {
      msg.style.color = "#0a7b28";
      msg.textContent = "Profile updated successfully.";
    }

    // Reuse existing popup logic
    const popup = document.getElementById('saveSuccessPopup');
    if (popup) {
      document.getElementById('popupTitle').textContent = "Profile Saved!";
      document.getElementById('popupMessage').textContent = "Your details have been updated successfully.";
      popup.classList.remove('hidden');
      popup.classList.add('show');

      setTimeout(() => {
        popup.classList.remove('show');
        popup.classList.add('hidden');
      }, 2500);

      document.getElementById('closePopupBtn').onclick = () => {
        popup.classList.remove('show');
        popup.classList.add('hidden');
      }
    }

    loadStudentProfile();

  } catch (err) {
    console.error("Student profile save error:", err);
    if (msg) {
      msg.style.color = "red";
      msg.textContent = "Failed to save: " + err.message;
    }
    btn.innerHTML = '<i class="fas fa-save"></i> Save Changes';
    btn.disabled = false;
  }
}

function bindStudentProfileHandler() {
    if (studentProfileHandlerBound) return;
    studentProfileHandlerBound = true;

    document.addEventListener("click", (e) => {
        const btn = e.target.closest("#editStudentBtn");
        if (!btn) return;
        handleStudentProfileEdit(btn);
    });
}

function initStudentProfile() {
    if (studentProfileInitialized) return;
    studentProfileInitialized = true;

    bindStudentProfileHandler();
}

// ==============================
// STUDENT: DRIVER NAME LOOKUP
// ==============================
async function loadDriverNameMap() {
    if (driverNameMap) return driverNameMap;
    try {
        const drivers = await fetchJSON("/api/drivers");
        driverNameMap = {};
        drivers.forEach(d => {
            if (d.userId) driverNameMap[d.userId] = d.name || d.fullName || d.userId;
        });
        return driverNameMap;
    } catch (err) {
        console.error("Failed to load drivers list:", err);
        driverNameMap = {};
        return driverNameMap;
    }
}

function resolveDriverName(driverId) {
    if (!driverId) return "Unassigned";
    return (driverNameMap && driverNameMap[driverId]) ? driverNameMap[driverId] : driverId;
}

// ==============================
// STUDENT: TRACKING HIGHLIGHT
// ==============================
function highlightMapBusByIndex(index) {
    const markers = window._mmuBusMarkers || [];
    if (!markers.length) return;

    const marker = markers[index % markers.length];
    if (!marker) return;

    // Reset any previous highlight
    markers.forEach(m => {
        if (m.getElement && m.getElement()) {
            m.getElement().style.boxShadow = "0 4px 10px rgba(0,0,0,0.2)";
            m.getElement().style.transform = "scale(1)";
        }
    });

    const el = marker.getElement && marker.getElement();
    if (el) {
        el.style.boxShadow = "0 0 0 6px rgba(255, 183, 3, 0.35)";
        el.style.transform = "scale(1.08)";
    }

    // Pan to marker
    if (window._mmuMapInstance) {
        window._mmuMapInstance.panTo(marker.getLatLng(), { animate: true, duration: 0.4 });
    }
}

function initActiveShuttleClick() {
    if (activeShuttleClickBound) return;
    activeShuttleClickBound = true;

    document.addEventListener("click", (e) => {
        const card = e.target.closest("[data-shuttle-index]");
        if (!card) return;

        const index = Number(card.dataset.shuttleIndex);
        if (!Number.isNaN(index)) {
            highlightMapBusByIndex(index);
        }

        // Visual highlight for selected card
        document.querySelectorAll("[data-shuttle-index]").forEach(el => {
            el.style.borderColor = "#e5e7eb";
            el.style.boxShadow = "0 6px 16px rgba(0,0,0,0.04)";
        });
        card.style.borderColor = "#ffb703";
        card.style.boxShadow = "0 10px 24px rgba(255, 183, 3, 0.2)";

        // Update tracking summary card
        const trackingTitle = document.getElementById("trackingRouteTitle");
        const trackingStatus = document.getElementById("trackingStatus");
        const trackingEta = document.getElementById("trackingEta");
        const trackingDriver = document.getElementById("trackingDriver");

        const routeId = card.dataset.routeId || "";
        selectedTrackingRouteId = routeId || null;
        const from = card.dataset.from || "";
        const to = card.dataset.to || "";
        const status = card.dataset.status || "Scheduled";
        const driver = card.dataset.driver || "Unassigned";

        if (trackingTitle) {
            trackingTitle.textContent = routeId ? `Tracking: ${routeId} (${from} → ${to})` : "Tracking: Shuttle";
        }
        if (trackingStatus) trackingStatus.textContent = status;
        if (trackingDriver) trackingDriver.textContent = driver;

        if (trackingEta) {
            if (status === "Delayed") {
                trackingEta.textContent = "Delayed - Please check updates";
            } else if (status === "Journey Started" || status === "Started" || status === "On-going") {
                trackingEta.textContent = "En route";
            } else {
                trackingEta.textContent = "On schedule";
            }
        }
    });
}

// Ensure the handler is bound even if other init blocks don't run
if (PAGE === "student") {
    bindStudentProfileHandler();
    document.addEventListener("DOMContentLoaded", () => {
        initStudentProfile();
        loadStudentProfile();
        // Keep tracking list fresh
        setInterval(() => {
            if (document.getElementById("tracking")?.classList.contains("active-section")) {
                loadActiveShuttles();
            }
        }, 20000);
    });
}

// ==============================
// DRIVER PROFILE LOGIC
// ==============================

// 1. Fetch & Load Profile Data
async function loadDriverProfile() {
    const user = getLoggedUser();
    if (!user) return;

    try {
        const data = await fetchJSON(`/api/driver/profile/${user.userId}`);
        
        // Populate fields
        document.getElementById('driverProfileId').value = data.userId || user.userId;
        document.getElementById('driverProfileName').value = data.fullName || '';
        document.getElementById('driverProfileEmail').value = data.email || '';
        document.getElementById('driverProfilePhone').value = data.phone || '';
        document.getElementById('driverProfileAge').value = data.age || '';
        document.getElementById('driverLicense').value = data.licenseNumber || '';

    } catch (err) {
        console.error("Error loading profile:", err);
    }
}

function initDriverProfile() {
  const btn = document.getElementById('editDriverProfileBtn');
  const msg = document.getElementById('driverProfileMsg');
  if (!btn) return;

  const editableFields = ['driverProfileEmail', 'driverProfilePhone', 'driverProfileAge', 'driverLicense'];
  let isEditing = false;

  btn.addEventListener('click', async () => {
    if (msg) msg.textContent = "";

    // MODE: EDIT
    if (!isEditing) {
      editableFields.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.disabled = false;
          el.style.backgroundColor = "#fff";
          el.style.borderColor = "#3450a1";
        }
      });
      btn.innerHTML = '<i class="fas fa-save"></i> Save Changes';
      isEditing = true;
      return;
    }

    // MODE: SAVE
    // --- VALIDATION START ---
    const phoneInput = document.getElementById('driverProfilePhone').value.trim();
    const phoneRegex = /^[0-9+\s-]+$/;

    if (phoneInput && !phoneRegex.test(phoneInput)) {
        if (msg) {
            msg.style.color = "red";
            msg.textContent = "Invalid phone number. Digits only.";
        }
        return; // Stop execution
    }

    const ageValue = document.getElementById('driverProfileAge').value ?? "";
    const age = parseAgeValue(ageValue);
    if (age !== null && !isValidAge(age)) {
        if (msg) {
            msg.style.color = "red";
            msg.textContent = "Age must be a number between 0 and 100.";
        }
        return;
    }
    // --- VALIDATION END ---

    try {
      const user = getLoggedUser();
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';

      const payload = {
        email: document.getElementById('driverProfileEmail').value.trim(),
        phone: phoneInput,
        age: age === null || Number.isNaN(age) ? null : age,
        licenseNumber: document.getElementById('driverLicense').value.trim()
      };

      await fetchJSON(`/api/driver/profile/${user.userId}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });

      // Lock fields again
      editableFields.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
          el.disabled = true;
          el.style.backgroundColor = "";
          el.style.borderColor = "";
        }
      });

      // Success Popup
      const popup = document.getElementById('saveSuccessPopup');
      if (popup) {
        document.getElementById('popupTitle').textContent = "Profile Saved!";
        document.getElementById('popupMessage').textContent = "Your details have been updated successfully.";
        popup.classList.remove('hidden');
        popup.classList.add('show');

        setTimeout(() => {
          popup.classList.remove('show');
          popup.classList.add('hidden');
        }, 2500);

        document.getElementById('closePopupBtn').onclick = () => {
          popup.classList.remove('show');
          popup.classList.add('hidden');
        }
      } else {
        alert("Profile Updated Successfully!");
      }

      btn.innerHTML = '<i class="fas fa-edit"></i> Edit Profile';
      btn.disabled = false;
      isEditing = false;

    } catch (err) {
      console.error("Save error:", err);
      if (msg) {
        msg.textContent = "Failed to save: " + err.message;
        msg.style.color = "red";
      }
      btn.innerHTML = '<i class="fas fa-save"></i> Save Changes';
      btn.disabled = false;
    }
  });
}



async function loadDriverRoutes() {
    const driverId = localStorage.getItem("userId"); // Ensure you get the ID
    const container = document.getElementById('routes-container'); // Make sure your HTML has this ID

    try {
        const response = await fetch(`/api/driver/my-route/${driverId}`);
        const routes = await response.json();

        // CLEAR the container first so we don't duplicate if function runs twice
        container.innerHTML = ''; 

        if (routes.length === 0) {
            container.innerHTML = '<p>No routes assigned.</p>';
            return;
        }

        // THIS LOOP IS THE KEY FIX
        routes.forEach(route => {
            // 1. Create the card HTML
            const cardHTML = `
                <div class="route-card"> <h3>Route: ${route.routeId}</h3>
                    <p>From: ${route.from}</p>
                    <p>To: ${route.to}</p>
                    <p>Time: ${new Date(route.departure).toLocaleTimeString()}</p>
                    <p>Status: ${route.currentStatus || 'Scheduled'}</p>
                    
                    <button onclick="updateStatus('${route.routeId}', 'Journey Started')">Start</button>
                    <button onclick="updateStatus('${route.routeId}', 'Completed')">Complete</button>
                </div>
            `;
            
            // 2. Append it to the container
            container.innerHTML += cardHTML;
        });

    } catch (error) {
        console.error("Error loading routes:", error);
    }
}

async function showRouteDetails(routeId) {
    try {
        const routes = await fetchJSON('/api/routes');
        const route = routes.find(r => r.id === routeId);
        
    if (route) {
        document.getElementById('selectedRouteId').textContent = route.id;
        document.getElementById('selectedRouteFromTo').textContent = `${route.from} → ${route.to}`;
        document.getElementById('selectedRouteTime').textContent = route.departure;
        
        const details = document.getElementById('routeDetails');
        if (details) {
            details.style.display = 'block';
        }
    }
    } catch (err) {
        console.error('Failed to load route details:', err);
    }
}

function hideRouteDetails() {
    const details = document.getElementById('routeDetails');
    if (details) {
        details.style.display = 'none';
    }
}

async function handleIncidentSubmission(e) {
    e.preventDefault();
    
    const role = localStorage.getItem("userRole");
    const userId = localStorage.getItem("userId");
    if (role !== 'Driver' || !userId) {
        alert('Please login as driver to report incidents');
        return;
    }
    const user = { userId, role };
    
    const form = e.target;
    const submitBtn = document.getElementById('submitIncidentBtn');
    const messageEl = document.getElementById('incidentMsg');
    
    // Get form data
    const routeId = document.getElementById('incidentRoute').value;
    const type = document.getElementById('incidentType').value;
    const severity = document.getElementById('incidentSeverity').value;
    const description = document.getElementById('incidentDescription').value.trim();
    
    // Validation
    if (!routeId || !type || !description) {
        showMessage(messageEl, 'Please fill all required fields', 'error');
        return;
    }
    
    if (description.length < 10) {
        showMessage(messageEl, 'Description must be at least 10 characters', 'error');
        return;
    }
    
    try {
        // Disable submit button
        submitBtn.disabled = true;
        submitBtn.innerHTML = '⏳ Submitting...';
        
        // Prepare incident data
        const incidentData = {
            driverId: user.userId,
            routeId: routeId,
            type: type,
            severity: severity,
            description: description,
            status: 'pending'
        };
        
        console.log('Submitting incident:', incidentData);
        
        // Submit to backend
        const result = await fetchJSON('/api/incidents/report', {
            method: 'POST',
            body: JSON.stringify(incidentData)
        });
        
        if (result.success) {
            showMessage(messageEl, '✅ Incident reported successfully! Coordinator has been notified.', 'success');
            showSuccessModal("Report Submitted ✅", "The coordinator has been notified of the incident.");
            resetIncidentForm();
            
            // Show success for 3 seconds
            setTimeout(() => {
                showMessage(messageEl, '', '');
            }, 3000);
            
        } else {
            showMessage(messageEl, `Error: ${result.message}`, 'error');
        }
        
    } catch (err) {
        console.error('Incident submission error:', err);
        showMessage(messageEl, `Failed to submit: ${err.message}`, 'error');
        
    } finally {
        // Re-enable submit button
        submitBtn.disabled = false;
        submitBtn.innerHTML = '📤 Submit Incident Report';
    }
}

function resetIncidentForm() {
    const form = document.getElementById('incidentForm');
    if (form) {
        form.reset();
        
        // Reset severity buttons
        document.querySelectorAll('.severity-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector('.severity-btn.medium').classList.add('active');
        document.getElementById('incidentSeverity').value = 'Medium';
        currentIncidentSeverity = 'Medium';
        
        // Hide route details
        hideRouteDetails();
        
        // Clear message
        showMessage(document.getElementById('incidentMsg'), '', '');
    }
}

function showMessage(element, message, type) {
    if (!element) return;
    
    element.textContent = message;
    element.style.color = type === 'error' ? '#dc3545' : 
                         type === 'success' ? '#0a7b28' : '#333';
}

// ==============================
// NEXT TRIP / FINISH SYSTEM
// ==============================

function showNextTripSection() {
    const section = document.getElementById('nextTripSection');
    if (section) {
        section.style.display = 'block';
        
        // Scroll to it
        setTimeout(() => {
            section.scrollIntoView({ behavior: 'smooth' });
        }, 500);
        
        // Start looking for next assignment
        findNextAssignment();
    }
}

function hideNextTripSection() {
    const section = document.getElementById('nextTripSection');
    if (section) {
        section.style.display = 'none';
    }
}

async function findNextAssignment() {
    const user = getLoggedUser();
    if (!user) return;
    
    const statusEl = document.getElementById('assignmentStatus');
    const assignmentDiv = document.getElementById('nextAssignment');
    const routeCard = document.getElementById('availableRouteCard');
    
    if (statusEl) statusEl.textContent = '🔍 Searching for available routes...';
    
    try {
        // Get available routes
        const response = await fetchJSON('/api/driver/available-routes');
        
        if (response.success && response.routes && response.routes.length > 0) {
            // Found routes!
            const route = response.routes[0];
            
            if (statusEl) statusEl.textContent = '✅ Found available route!';
            
            // Hide searching message, show route card
            if (assignmentDiv) assignmentDiv.style.display = 'none';
            if (routeCard) {
                routeCard.style.display = 'block';
                
                // Fill route details
                document.getElementById('availableRouteId').textContent = route.routeId;
                document.getElementById('availableRouteFrom').textContent = route.from;
                document.getElementById('availableRouteTo').textContent = route.to;
                document.getElementById('availableRouteTime').textContent = route.departureTime;
                
                // Store route ID for acceptance
                window.availableRouteId = route.routeId;
            }
            
        } else {
            // No routes available
            if (statusEl) {
                statusEl.textContent = response.message || 'No routes available at the moment.';
            }
        }
        
    } catch (err) {
        console.error('Find next assignment error:', err);
        if (statusEl) {
            statusEl.textContent = 'Error searching for routes. Try again.';
        }
    }
}

async function acceptAvailableRoute() {
    const user = getLoggedUser();
    const routeId = window.availableRouteId;
    
    if (!user || !routeId) {
        alert('No route selected');
        return;
    }
    
    try {
        const acceptBtn = document.getElementById('acceptRouteBtn');
        if (acceptBtn) {
            acceptBtn.disabled = true;
            acceptBtn.innerHTML = '⏳ Accepting...';
        }
        
        const result = await fetchJSON(`/api/driver/accept-route/${routeId}`, {
            method: 'POST',
            body: JSON.stringify({ driverId: user.userId })
        });
        
        if (result.success) {
            alert(`✅ Route accepted!\n\nNew Route: ${routeId}\n${result.route.from} → ${result.route.to}\nTime: ${result.route.departureTime}`);
            
            // Hide next trip section
            hideNextTripSection();
            
            // Clear any saved journey status
            localStorage.removeItem('currentJourneyStatus');
            
            // Refresh the page to show new route
            setTimeout(() => {
                window.location.reload();
            }, 1500);
            
        } else {
            alert(`Failed to accept route: ${result.message}`);
            if (acceptBtn) {
                acceptBtn.disabled = false;
                acceptBtn.innerHTML = '✅ Accept This Route';
            }
        }
        
    } catch (err) {
        console.error('Accept route error:', err);
        alert('Error accepting route: ' + err.message);
        
        const acceptBtn = document.getElementById('acceptRouteBtn');
        if (acceptBtn) {
            acceptBtn.disabled = false;
            acceptBtn.innerHTML = '✅ Accept This Route';
        }
    }
}

function initNextTripSystem() {
    console.log('🚀 Initializing next trip system...');
    
    // Refresh assignment button
    document.getElementById('refreshAssignmentBtn')?.addEventListener('click', findNextAssignment);
    
    // Notify coordinator button
    document.getElementById('notifyCoordinatorBtn')?.addEventListener('click', async () => {
        const user = getLoggedUser();
        if (!user) return;
        
        try {
            const result = await fetchJSON('/api/driver/notify-coordinator', {
                method: 'POST',
                body: JSON.stringify({
                    driverId: user.userId,
                    message: 'Driver available for next assignment'
                })
            });
            
            if (result.success) {
                alert('✅ Coordinator notified! They will assign you a route soon.');
            } else {
                alert('Failed to notify coordinator');
            }
        } catch (err) {
            alert('Error: ' + err.message);
        }
    });
    
    // Finish shift button
    document.getElementById('finishShiftBtn')?.addEventListener('click', () => {
        if (confirm('Finish your shift and logout?')) {
            localStorage.clear();
            window.location.href = 'login.html';
        }
    });
    
    // Accept route button
    document.getElementById('acceptRouteBtn')?.addEventListener('click', acceptAvailableRoute);
    
    // Check if we should show next trip section on page load
    const savedStatus = localStorage.getItem('currentJourneyStatus');
    if (savedStatus === 'completed' || savedStatus === 'cancelled') {
        console.log('📱 Showing next trip section from saved status');
        
        // Update completion info
        const user = getLoggedUser();
        if (user) {
            fetchJSON(`/api/driver/my-route/${user.userId}`)
                .then(route => {
                    if (route) {
                        document.getElementById('completedRouteInfo').textContent = 
                            `${route.from} → ${route.to}`;
                        document.getElementById('completionTime').textContent = 
                            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                    }
                })
                .catch(console.error);
        }
        
        // Show section after a delay
        setTimeout(() => {
            showNextTripSection();
        }, 1000);
    }
}

// ==============================
// UPDATE STATUS FUNCTION TO TRIGGER NEXT TRIP
// ==============================

// Replace your current updateStatus function with this:
async function updateStatus(newStatus) {
    const user = getLoggedUser();
    if (!user || user.role !== 'Driver') return;
    
    // Get driver's assigned route
    let routeId;
    try {
        const route = await fetchJSON(`/api/driver/my-route/${user.userId}`);
        if (!route) {
            alert('No route assigned to you');
            return;
        }
        routeId = route.routeId;
    } catch (err) {
        alert('Failed to get your assigned route');
        return;
    }
    
    // Confirmation for critical actions
    if (newStatus === 'Cancelled') {
        if (!confirm('⚠️ CANCEL THE ENTIRE JOURNEY? This cannot be undone! All students will be notified.')) {
            return;
        }
    }
    
    if (newStatus === 'Completed') {
        if (!confirm('✅ Complete the journey? This will record the completion time.')) {
            return;
        }
    }
    
    try {
        document.getElementById('statusMessage').textContent = 'Updating...';
        document.getElementById('statusMessage').style.color = '#666';
        
        const result = await fetchJSON(`/api/driver/update-status/${routeId}`, {
            method: 'PUT',
            body: JSON.stringify({ status: newStatus })
        });
        
        // Update local state
        if (window.currentRouteStatus !== undefined) {
            window.currentRouteStatus = newStatus;
        }
        
        // Show success message
        document.getElementById('statusMessage').textContent = result.message;
        document.getElementById('statusMessage').style.color = '#0a7b28';
        
        // Update UI
        if (typeof updateButtonStates === 'function') {
            updateButtonStates();
        }
        
        // Load current status
        if (typeof loadCurrentStatus === 'function') {
            loadCurrentStatus();
        }
        
        // If cancelled or completed, show next trip section
        if (newStatus === 'Cancelled' || newStatus === 'Completed') {
            // Save status to localStorage
            localStorage.setItem('currentJourneyStatus', newStatus.toLowerCase());
            
            // Update completion info
            const route = await fetchJSON(`/api/driver/my-route/${user.userId}`);
            if (route) {
                document.getElementById('completedRouteInfo').textContent = 
                    `${route.from} → ${route.to}`;
                document.getElementById('completionTime').textContent = 
                    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            }
            
            // Show next trip section after delay
            setTimeout(() => {
                showNextTripSection();
            }, 1500);
        }
        
    } catch (err) {
        document.getElementById('statusMessage').textContent = 'Failed to update: ' + err.message;
        document.getElementById('statusMessage').style.color = '#dc3545';
    }
}

// ==============================
// UPDATE INITIALIZATION
// ==============================

// Update your DOMContentLoaded event listener:
document.addEventListener('DOMContentLoaded', () => {
    // ... existing code ...
    
    // Initialize incident reporting
    initIncidentReporting();
    
    // Initialize next trip system
    initNextTripSystem();
    
    // Initialize driver dashboard if on driver page
    if (window.location.pathname.includes('driver.html') || 
        document.getElementById('status-control')) {
        
        // Initialize button click events
        document.querySelectorAll('.action-btn[data-status]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if (!btn.disabled) {
                    updateStatus(btn.dataset.status);
                }
            });
        });
        
        // Load initial data
        loadDriverRoute();
        
        // Check for saved journey status
        const savedStatus = localStorage.getItem('currentJourneyStatus');
        if (savedStatus === 'completed' || savedStatus === 'cancelled') {
            console.log('Restoring from saved status:', savedStatus);
        }
    }
});

// ==============================
// COORDINATOR DASHBOARD FUNCTIONS
// ==============================
async function loadCoordinatorDashboard() {
    console.log('Loading coordinator dashboard with notifications...');
    
    try {
        // 1. Load routes count
        const routes = await fetchJSON('/api/routes');
        const routeCountEl = document.getElementById('totalRoutes');
        if (routeCountEl) routeCountEl.textContent = routes.length;
        
        // 2. Load today's bookings
        const today = new Date().toISOString().split('T')[0];
        const bookingsResponse = await fetch(`/api/bookings?date=${today}`);
        const bookings = await bookingsResponse.json().catch(() => []);
        const bookingCountEl = document.getElementById('totalBookings');
        if (bookingCountEl) bookingCountEl.textContent = Array.isArray(bookings) ? bookings.length : 0;
        
        // 3. Load incidents & handle Notification Icon
        const incidentsResponse = await fetch('/api/incidents');
        const incidents = await incidentsResponse.json().catch(() => []);
        const pendingIncidents = Array.isArray(incidents) ? 
            incidents.filter(i => i.status === 'pending') : [];
        
        // Update Dashboard Main Card
        const incidentCountEl = document.getElementById('totalIncidents');
        if (incidentCountEl) incidentCountEl.textContent = pendingIncidents.length;
        
       // Update the NEW Navigation Bell Badge
        const navBadge = document.getElementById('navIncidentBadge');
        if (navBadge) {
            if (pendingIncidents.length > 0) {
                navBadge.textContent = pendingIncidents.length;
                navBadge.style.display = 'block';
                // REMOVED THE PULSE EFFECT HERE
            } else {
                navBadge.style.display = 'none';
                // REMOVED THE PULSE REMOVAL HERE (Not needed anymore)
            }
        }

        // 4. Update existing UI badges (Quick Actions/Tabs)
        const pendingBadge = document.getElementById('pendingIncidentsBadge');
        const quickBadge = document.getElementById('quickIncidentsBadge');
        
        if (pendingBadge) {
            pendingBadge.textContent = pendingIncidents.length;
            pendingBadge.style.display = pendingIncidents.length > 0 ? 'inline' : 'none';
        }
        
        if (quickBadge) {
            quickBadge.textContent = pendingIncidents.length;
            quickBadge.style.display = pendingIncidents.length > 0 ? 'inline' : 'none';
        }
        
        // 5. Load active drivers
        const driversResponse = await fetch('/api/drivers');
        const drivers = await driversResponse.json().catch(() => []);
        const driverCountEl = document.getElementById('activeDrivers');
        if (driverCountEl) driverCountEl.textContent = Array.isArray(drivers) ? drivers.length : 0;
        
        // 6. Load recent activity feed
        loadRecentActivity();
        
    } catch (err) {
        console.error('Dashboard load error:', err);
        
        // Set fallback values safely
        const ids = ['totalRoutes', 'totalBookings', 'totalIncidents', 'activeDrivers'];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = '0';
        });
    }
}

async function loadRecentActivity() {
    try {
        // Get recent routes
        const routes = await fetchJSON('/api/routes');
        const recentRoutes = routes.slice(0, 3);
        
        // Get recent incidents
        const incidentsResponse = await fetch('/api/incidents');
        const incidents = await incidentsResponse.json().catch(() => []);
        const recentIncidents = Array.isArray(incidents) ? incidents.slice(0, 2) : [];
        
        const activities = [];
        
        // Add route activities
        recentRoutes.forEach(route => {
            activities.push({
                type: 'route',
                description: `Route ${route.id}: ${route.from} → ${route.to}`,
                timestamp: 'Just now'
            });
        });
        
        // Add incident activities
        recentIncidents.forEach(incident => {
            activities.push({
                type: 'incident',
                description: `Incident reported: ${incident.type || 'Unknown'}`,
                timestamp: 'Recently'
            });
        });
        
        const container = document.getElementById('recentActivityList');
        if (container) {
            if (activities.length === 0) {
                container.innerHTML = `
                    <div class="activity-item">
                        <i class="fas fa-info-circle"></i>
                        <span>No recent activity</span>
                    </div>
                `;
                return;
            }
            
            container.innerHTML = activities.map(activity => `
                <div class="activity-item">
                    <i class="fas fa-${activity.type === 'route' ? 'route' : 'exclamation-triangle'}"></i>
                    <span>${activity.description}</span>
                    <small style="margin-left: auto; color: #999;">${activity.timestamp}</small>
                </div>
            `).join('');
        }
        
    } catch (err) {
        console.error('Activity load error:', err);
    }
}

// ==============================
// COORDINATOR INCIDENT MANAGEMENT
// ==============================

async function loadCoordinatorIncidents(filterStatus = 'pending') {
    console.log('Loading incidents for status:', filterStatus);
    const tbody = document.getElementById('coordinatorIncidentsBody');
    if (!tbody) return;

    try {
        const incidents = await fetchJSON('/api/incidents');
        
        if (!Array.isArray(incidents)) {
            console.error('Invalid data received:', incidents);
            return;
        }

        // Filter by the status (pending, approved, or rejected)
        const filteredIncidents = incidents.filter(incident => incident.status === filterStatus);
        
        // DRAW THE TABLE - Passing filterStatus so it knows when to show buttons
        updateIncidentsTable(filteredIncidents, filterStatus);
        
        // Update the summary cards at the bottom
        updateIncidentSummary(incidents);
        
        // Update the red badge number on the Tab button
        const pendingCount = incidents.filter(i => i.status === 'pending').length;
        const tabBadge = document.getElementById('pendingTabBadge');
        if (tabBadge) tabBadge.textContent = pendingCount;
        
    } catch (err) {
        console.error('Incidents load error:', err);
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="text-center" style="color: #dc3545; padding: 20px;">
                    <i class="fas fa-exclamation-circle"></i> Error connecting to server: ${err.message}
                </td>
            </tr>
        `;
    }
}

function updateIncidentsTable(incidents, currentFilter) {
    const container = document.getElementById('coordinatorIncidentsBody');
    
    if (incidents.length === 0) {
        container.innerHTML = `<tr><td colspan="6" class="text-center" style="padding: 30px; color: #666;">No ${currentFilter} reports found.</td></tr>`;
        return;
    }
container.innerHTML = incidents.map(incident => `
    <tr>
        <td><strong>${incident.incidentId || incident.id || incident._id}</strong></td>
        <td>${incident.driverId || incident.reporterId || 'Unknown'}</td>
        <td>${incident.routeId || 'N/A'}</td>
        <td>${incident.type}</td>
        
        <td title="${incident.description}" style="max-width: 250px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #555;">
            ${incident.description || '-'}
        </td>

        <td>
            <span class="severity-badge ${(incident.severity || 'medium').toLowerCase()}">
                ${incident.severity || 'Medium'}
            </span>
        </td>
        <td style="text-align: center;">
            ${currentFilter === 'pending' ? `
                <div style="display: flex; gap: 8px; justify-content: center;">
                    <button class="btn-small btn-edit" onclick="approveIncident('${incident.id || incident._id}', this)">
                        <i class="fas fa-check"></i> Accept
                    </button>
                    <button class="btn-small btn-delete" onclick="rejectIncident('${incident.id || incident._id}', this)">
                        <i class="fas fa-times"></i> Reject
                    </button>
                </div>
            ` : `
                <span class="status-badge ${currentFilter}" style="text-transform: uppercase; font-size: 0.75rem;">
                    ${currentFilter}
                </span>
            `}
        </td>
    </tr>
`).join('');
}
function updateIncidentSummary(incidents) {
    if (!Array.isArray(incidents)) return;
    
    const counts = {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0
    };
    
    incidents.forEach(incident => {
        const severity = (incident.severity || 'medium').toLowerCase();
        if (counts.hasOwnProperty(severity)) {
            counts[severity]++;
        }
    });
    
    document.getElementById('criticalIncidents').textContent = counts.critical;
    document.getElementById('highIncidents').textContent = counts.high;
    document.getElementById('mediumIncidents').textContent = counts.medium;
    document.getElementById('lowIncidents').textContent = counts.low;
}

async function viewIncidentDetails(incidentId) {
    try {
        const response = await fetch(`/api/incidents/${incidentId}`);
        const incident = await response.json();
        
        if (!incident) {
            alert('Incident not found');
            return;
        }
        
        const modalContent = document.getElementById('incidentModalContent');
        modalContent.innerHTML = `
            <div class="incident-detail">
                <label>Incident ID:</label>
                <div>${incident.incidentId || incident._id}</div>
            </div>
            
            <div class="incident-detail">
                <label>Driver:</label>
                <div>${incident.driverId || 'Unknown'}</div>
            </div>
            
            <div class="incident-detail">
                <label>Route:</label>
                <div>${incident.routeId || 'N/A'}</div>
            </div>
            
            <div class="incident-detail">
                <label>Type:</label>
                <div>${incident.type || 'Unknown'}</div>
            </div>
            
            <div class="incident-detail">
                <label>Severity:</label>
                <div>
                    <span class="severity-badge ${(incident.severity || 'medium').toLowerCase()}">
                        ${incident.severity || 'Medium'}
                    </span>
                </div>
            </div>
            
            <div class="incident-detail">
                <label>Status:</label>
                <div>
                    <span class="status-badge ${incident.status || 'pending'}">
                        ${incident.status || 'Pending'}
                    </span>
                </div>
            </div>
            
            <div class="incident-detail">
                <label>Reported At:</label>
                <div>${incident.reportedAt ? 
                    new Date(incident.reportedAt).toLocaleString() : 
                    'Unknown'}</div>
            </div>
            
            <div class="incident-description">
                <label>Description:</label>
                <p>${incident.description || 'No description provided'}</p>
            </div>
            
            ${incident.coordinatorNotes ? `
                <div class="incident-detail">
                    <label>Coordinator Notes:</label>
                    <div>${incident.coordinatorNotes}</div>
                </div>
            ` : ''}
            
            ${incident.status === 'pending' ? `
                <div class="coordinator-actions">
                    <h4>Take Action:</h4>
                    <textarea id="coordinatorNotesText" class="coordinator-notes" 
                              placeholder="Add notes about this incident..."></textarea>
                    <div class="modal-actions">
                        <button class="btn-approve" onclick="approveIncident('${incidentId}')">
                            <i class="fas fa-check"></i> Approve
                        </button>
                        <button class="btn-reject" onclick="rejectIncident('${incidentId}')">
                            <i class="fas fa-times"></i> Reject
                        </button>
                        <button class="btn-investigate" onclick="markUnderInvestigation('${incidentId}')">
                            <i class="fas fa-search"></i> Investigate
                        </button>
                    </div>
                </div>
            ` : ''}
        `;
        
        document.getElementById('incidentModal').style.display = 'flex';
        
    } catch (err) {
        console.error('Incident details error:', err);
        alert('Failed to load incident details');
    }
}

async function approveIncident(incidentId, btn) {
  // 1. Visually remove the row immediately
  if (btn && btn.closest) btn.closest("tr")?.remove();

  // 2. Send update to server
  await fetchJSON(`/api/incidents/${incidentId}/approve`, {
    method: "PUT"
  });

  // 3. REFRESH DASHBOARD (This updates the notification number immediately)
  loadCoordinatorDashboard(); 
}

async function rejectIncident(incidentId, btn) {
  // 1. Visually remove the row immediately
  if (btn && btn.closest) btn.closest("tr")?.remove();

  // 2. Send update to server
  await fetchJSON(`/api/incidents/${incidentId}/reject`, {
    method: "PUT"
  });

  // 3. REFRESH DASHBOARD (This updates the notification number immediately)
  loadCoordinatorDashboard(); 
}



function decreasePendingBadge() {
  const badge = document.getElementById("pendingTabBadge");
  if (!badge) return;

  let count = parseInt(badge.textContent) || 0;
  count = Math.max(0, count - 1);

  badge.textContent = count;
  badge.style.display = count > 0 ? "inline-block" : "none";
}


async function markUnderInvestigation(incidentId) {
    try {
        const notes = document.getElementById('coordinatorNotesText')?.value || '';
        
        const response = await fetch(`/api/incidents/${incidentId}/investigate`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                status: 'under_review',
                coordinatorNotes: notes 
            })
        });
        
        if (response.ok) {
            showSuccessModal('Marked for Investigation', 'The incident is now under review.');
            closeIncidentModal();
            loadCoordinatorIncidents();
        } else {
            alert('Failed to update incident status');
        }
        
    } catch (err) {
        console.error('Investigation update error:', err);
        alert('Error updating incident status');
    }
}

function closeIncidentModal() {
    document.getElementById('incidentModal').style.display = 'none';
}
// ==============================
// ADMIN DASHBOARD FUNCTIONS
// ==============================

async function loadAdminDashboard() {
    console.log('Loading admin dashboard...');
    
    try {
        // Load routes count
        const routes = await fetchJSON('/api/routes');
        document.getElementById('totalRoutes').textContent = routes.length;
        
        // Load users count
        const users = await fetchJSON('/api/admin/users');
        document.getElementById('totalUsers').textContent = users.length;
        
        // Load incidents count
        const incidentsResponse = await fetch('/api/incidents');
        const incidents = await incidentsResponse.json().catch(() => []);
        const pendingIncidents = Array.isArray(incidents) ? 
            incidents.filter(i => i.status === 'pending') : [];
        document.getElementById('totalIncidents').textContent = pendingIncidents.length;
        
        // Load active drivers count
        const drivers = users.filter(u => u.role === 'Driver');
        document.getElementById('activeDrivers').textContent = drivers.length;
        
        // Load recent activity
        loadAdminRecentActivity();
        
    } catch (err) {
        console.error('Admin dashboard load error:', err);
        // Set fallback values
        document.getElementById('totalRoutes').textContent = '0';
        document.getElementById('totalUsers').textContent = '0';
        document.getElementById('totalIncidents').textContent = '0';
        document.getElementById('activeDrivers').textContent = '0';
    }
}
async function loadBookingSchedule() {
  const bookingTbody = document.getElementById('bookingScheduleBody');
  const routeSelect = document.getElementById('routeSelect');
  if (!bookingTbody) return;

  try {
    const routesData = await fetchJSON("/api/routes");
    
    // ✅ FIX: Filter out Cancelled routes here too
    const routes = routesData.filter(r => r.currentStatus !== 'Cancelled');
    
    // --- 1. Update Dropdown ---
    routeSelect.innerHTML = '<option value="">-- Choose a Route --</option>';
    routes.forEach(r => {
      const max = r.capacity || 24;
      const booked = r.bookedCount || 0;
      const available = max - booked;
      const isFull = available <= 0;
      
      const option = document.createElement('option');
      option.value = r._id;
      option.dataset.departure = r.departureTime || r.departure;
      option.textContent = `${r.routeId} (${r.departureTime || r.departure}) - ${isFull ? 'FULL' : available + ' seats'}`;
      if (isFull) {
          option.disabled = true;
          option.style.color = 'red';
      }
      routeSelect.appendChild(option);
    });

    // --- 2. Update Table ---
    if (routes.length === 0) {
      bookingTbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 40px; color: #64748b;">No shuttles available.</td></tr>`;
      return;
    }

    bookingTbody.innerHTML = routes.map(route => {
      // Calculate seats
      const max = route.capacity || 24;
      const booked = route.bookedCount || 0;
      const available = max - booked;
      const isFull = available <= 0;

      // Color logic
      const seatColor = isFull ? '#dc3545' : (available < 5 ? '#e67e22' : '#28a745');
      const badgeText = isFull ? 'SOLD OUT' : `${available} Seats Left`;

      return `
      <tr id="row-${route._id}" style="transition: all 0.3s ease; opacity: ${isFull ? '0.7' : '1'};">
        <td style="padding: 15px; font-weight:bold; color:#3450a1;">
            ${route.routeId || 'Bus'}
        </td>
        <td>${route.from}</td>
        <td>${route.to}</td>
        <td style="font-weight: 600;">${route.departureTime || route.departure}</td>
        
        <td style="text-align: center; vertical-align: middle;">
          <div style="display: flex; flex-direction: column; align-items: center; gap: 5px;">
            <button class="btn-primary" 
                    style="padding: 8px 20px; border-radius: 8px; font-size: 0.9rem; min-width: 110px; ${isFull ? 'background: #ccc; cursor: not-allowed; border:none;' : ''}" 
                    onclick="${isFull ? '' : `selectRouteForBooking('${route._id}')`}"
                    ${isFull ? 'disabled' : ''}>
              ${isFull ? 'Full' : 'Book'}
            </button>
            <span style="font-size: 0.75rem; font-weight: 700; color: ${seatColor}; text-transform: uppercase;">
              ${badgeText}
            </span>
          </div>
        </td>
      </tr>
    `}).join('');

  } catch (err) {
    console.error("Booking Table Error:", err);
    bookingTbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: red;">Failed to load routes.</td></tr>`;
  }
}
// UPDATE your DOMContentLoaded at the bottom of script.js:
if (PAGE === "student") {
    initBookingForm();
    loadMyBookings();
    initMMUMap();     // This brings your map back
    initStudentTabs(); // This fixes the navigation
    loadStudentSchedule(); // This fills your home table
    loadBookingSchedule(); // This fills your booking page table
    initStudentIncidentReporting();
}

async function loadAdminRecentActivity() {
    try {
        // Get recent users created
        const users = await fetchJSON('/api/admin/users');
        const recentUsers = users.slice(0, 3);
        
        // Get recent routes
        const routes = await fetchJSON('/api/routes');
        const recentRoutes = routes.slice(0, 2);
        
        const activities = [];
        
        // Add user activities
        recentUsers.forEach(user => {
            activities.push({
                type: 'user',
                description: `${user.role} created: ${user.fullName}`,
                timestamp: 'Recently'
            });
        });
        
        // Add route activities
        recentRoutes.forEach(route => {
            activities.push({
                type: 'route',
                description: `Route ${route.id}: ${route.from} → ${route.to}`,
                timestamp: 'Recently'
            });
        });
        
        const container = document.getElementById('recentActivityList');
        if (container) {
            if (activities.length === 0) {
                container.innerHTML = `
                    <div class="activity-item">
                        <i class="fas fa-info-circle"></i>
                        <span>No recent activity</span>
                    </div>
                `;
                return;
            }
            
            container.innerHTML = activities.map(activity => `
                <div class="activity-item">
                    <i class="fas fa-${activity.type === 'user' ? 'user' : 'route'}"></i>
                    <span>${activity.description}</span>
                    <small style="margin-left: auto; color: #999;">${activity.timestamp}</small>
                </div>
            `).join('');
        }
        
    } catch (err) {
        console.error('Activity load error:', err);
    }
}
function selectRouteForBooking(routeId) {
  const routeSelect = document.getElementById('routeSelect');
  const bookingForm = document.getElementById('bookingForm');
  
  if (!routeSelect) return;

  // 1. Set the value in the dropdown
  routeSelect.value = routeId;

  // 2. Visual Feedback: Highlight the selected row temporarily
  const allRows = document.querySelectorAll('#bookingScheduleBody tr');
  allRows.forEach(row => row.style.background = "transparent"); // Reset others
  
  const selectedRow = document.getElementById(`row-${routeId}`);
  if (selectedRow) {
    selectedRow.style.background = "rgba(255, 183, 3, 0.1)"; // Soft yellow highlight
  }

  // 3. Visual Feedback: Highlight the dropdown field
  routeSelect.style.borderColor = "#ffb703";
  routeSelect.style.transform = "scale(1.02)";
  
  // 4. Smooth scroll to the form
  if (bookingForm) {
    bookingForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // 5. Reset the dropdown style after a moment
  setTimeout(() => {
    routeSelect.style.borderColor = "#3450a1";
    routeSelect.style.transform = "scale(1)";
  }, 1500);
}
function initStudentTabs() {
    const navLinks = document.querySelectorAll('.top-nav nav a');
    // This targets both the hero and the standard sections
   const sections = document.querySelectorAll('.section');


    function switchTab(targetHref) {
        if (!targetHref || targetHref === '#' || targetHref.includes('logout')) return;

        const targetId = targetHref.replace('#', '');
        
        // hide all normal sections
sections.forEach(sec => {
    sec.classList.remove('active-section');
    sec.style.display = 'none';
});

// handle HERO separately
const hero = document.getElementById('home');
if (hero) {
    hero.classList.remove('active-section');
    hero.style.display = 'none';
}

        
        // 2. Show only the one you clicked
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
            targetEl.classList.add('active-section');
            targetEl.style.display = 'block'; 
        }

        // ✅ Fix Leaflet rendering when Tracking is opened
if (targetId === "tracking") {
  // create map only once
  if (!window._mmuMapInited) {
    initMMUMap();
    window._mmuMapInited = true;
  }

  // force Leaflet to recalc size after display:block
  setTimeout(() => {
    if (window._mmuMapInstance) {
      window._mmuMapInstance.invalidateSize();
    }
  }, 250);

  // Load active shuttles list for students
  if (typeof loadActiveShuttles === "function") {
    loadActiveShuttles();
  }
}

        // 3. Update the button highlight
        navLinks.forEach(link => {
            link.classList.remove('nav-active');
            if (link.getAttribute('href') === targetHref) {
                link.classList.add('nav-active');
            }
        });
    }

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href');
            if (href && href.startsWith('#')) {
                e.preventDefault();
                switchTab(href);
            }
        });
    });

    // Default to Home on load
    const currentHash = window.location.hash || '#home';
    switchTab(currentHash);
}

// Inside your DOMContentLoaded at the bottom:
if (PAGE === "student") {
    initBookingForm();
    loadMyBookings();
    initMMUMap();
    initStudentTabs(); // Call the tab logic
}
function getStatusColor(status) {
    const colors = {
        'Scheduled': '#9E9E9E',       // Gray
        'Journey Started': '#4CAF50', // Green
        'On-going': '#2196F3',        // Blue
        'Delayed': '#FF9800',         // Orange
        'Completed': '#9C27B0',       // Purple
        'Cancelled': '#F44336'        // Red
    };
    return colors[status] || '#9E9E9E';
}

function showSection(sectionId) {
    // 1. Hide all sections
    document.querySelectorAll('.admin-section').forEach(sec => {
        sec.classList.add('hidden');
    });
    
    // 2. Show selected section
    const el = document.getElementById(sectionId);
    if (el) {
        el.classList.remove('hidden');
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    // --- ADD THIS TO FIX THE NAVBAR ---
    // 3. Update navbar highlights
    document.querySelectorAll('.top-nav nav a[data-section]').forEach(link => {
        if (link.dataset.section === sectionId) {
            link.classList.add('nav-active');
        } else {
            link.classList.remove('nav-active');
        }
    });
}


// ==============================
// GLOBAL LOGOUT LOGIC
// ==============================
function initLogout() {
  const btn = document.getElementById("logoutBtn");
  if (!btn) return;

  btn.addEventListener("click", (e) => {
    e.preventDefault();
    
    // Optional: Add a confirmation
    if(confirm("Are you sure you want to logout?")) {
        localStorage.clear();
        window.location.href = "login.html";
    }
  });
}
// ==============================
// UPDATE DOMContentLoaded
// ==============================

// In your existing DOMContentLoaded event, add:
document.addEventListener('DOMContentLoaded', () => {
    // ... your existing code ...
    
    // Load admin dashboard stats
    loadAdminDashboard();
    
    // Update stats every 30 seconds
    setInterval(loadAdminDashboard, 30000);
});
// ==============================
// TRACKING FUNCTIONS
// ==============================

async function loadActiveShuttles() {
    const list = document.getElementById('activeShuttlesList');
    if (!list) {
        console.error("Target list 'activeShuttlesList' not found in DOM.");
        return;
    }

    try {
        await loadDriverNameMap();
        const routesData = await fetchJSON('/api/routes');
        const allRoutes = Array.isArray(routesData) ? routesData : [];
        
        if (!allRoutes || allRoutes.length === 0) {
            list.innerHTML = `<div style="text-align: center; padding: 20px; color: #64748b;">No routes assigned yet.</div>`;
            return;
        }
        
        const filtered = allRoutes;

        if (window._mmuMapInstance && typeof window.renderMMUBuses === "function") {
            window.renderMMUBuses(filtered.length);
        }

        // Generate cards for the list
        list.innerHTML = filtered.map((route, index) => {
            const status = route.currentStatus || 'Scheduled';
            const color = typeof getStatusColor === 'function' ? getStatusColor(status) : '#9E9E9E';
            const driverName = resolveDriverName(route.driverAssigned || route.driver);

            return `
                <div data-shuttle-index="${index}" data-route-id="${route.routeId || route.id || route._id}" data-from="${route.from}" data-to="${route.to}" data-status="${status}" data-driver="${driverName}" style="padding: 14px 16px; border-radius: 16px; border: 1px solid #e5e7eb; background: white; margin-bottom: 12px; box-shadow: 0 6px 16px rgba(0,0,0,0.04); cursor: pointer;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                        <strong style="color: #22316f;">${route.routeId || route.id || route._id}</strong>
                        <span style="background: ${color}; color: white; padding: 4px 10px; border-radius: 999px; font-size: 0.7rem; font-weight: 700;">
                            ${status}
                        </span>
                    </div>
                    <div style="font-size: 0.9rem; color: #64748b; margin-bottom: 8px;">
                        ${route.from} → ${route.to}
                    </div>
                    <div style="font-size: 0.85rem; color: #3450a1;">
                        <i class="far fa-clock"></i> ${route.departureTime || route.departure || '-'}
                    </div>
                </div>
            `;
        }).join('');

        initActiveShuttleClick();

        // Refresh tracking summary if a route is selected
        if (selectedTrackingRouteId) {
            const current = routesData.find(r => (r.routeId || r.id || r._id) === selectedTrackingRouteId);
            const trackingTitle = document.getElementById("trackingRouteTitle");
            const trackingStatus = document.getElementById("trackingStatus");
            const trackingEta = document.getElementById("trackingEta");
            const trackingDriver = document.getElementById("trackingDriver");

            if (!current) {
                if (trackingTitle) trackingTitle.textContent = "Selection Required";
                if (trackingStatus) trackingStatus.textContent = "No longer active";
                if (trackingEta) trackingEta.textContent = "--";
                if (trackingDriver) trackingDriver.textContent = "--";
            } else {
                const status = current.currentStatus || "Scheduled";
                if (trackingTitle) {
                    trackingTitle.textContent = `Tracking: ${current.routeId || current.id || current._id} (${current.from} → ${current.to})`;
                }
                if (trackingStatus) trackingStatus.textContent = status;
                if (trackingDriver) trackingDriver.textContent = resolveDriverName(current.driverAssigned || current.driver);
                if (trackingEta) {
                    if (status === "Delayed") {
                        trackingEta.textContent = "Delayed - Please check updates";
                    } else if (status === "Journey Started" || status === "Started" || status === "On-going") {
                        trackingEta.textContent = "En route";
                    } else {
                        trackingEta.textContent = "On schedule";
                    }
                }
            }
        }
        
    } catch (err) {
        console.error('Tracking feed error:', err);
        list.innerHTML = `<div style="text-align: center; padding: 20px; color: #dc3545;">Error loading live feed.</div>`;
    }
}

async function trackShuttle(routeId) {
    try {
        const routes = await fetchJSON('/api/routes');
        const shuttle = routes.find(r => (r.routeId || r.id || r._id) === routeId);
        
        if (!shuttle) {
            alert('Shuttle not found');
            return;
        }
        
        document.getElementById('trackingRouteTitle').textContent = 
            `Tracking: ${shuttle.routeId || shuttle.id || shuttle._id} (${shuttle.from} → ${shuttle.to})`;
        const currentLocEl = document.getElementById('trackingCurrentLocation');
        if (currentLocEl) {
            currentLocEl.textContent = shuttle.currentStatus === 'Journey Started' ? 'En route' : 'At station';
        }
        const statusEl = document.getElementById('trackingStatus');
        if (statusEl) statusEl.textContent = shuttle.currentStatus || 'Scheduled';
        const driverEl = document.getElementById('trackingDriver');
        if (driverEl) driverEl.textContent = resolveDriverName(shuttle.driverAssigned || shuttle.driver) || 'Unassigned';
        
        // In a real app, you would update the map here
        // For now, show a message
        const mapDiv = document.getElementById('mmuMap');
        mapDiv.innerHTML = `
            <div style="text-align: center; padding: 40px; color: #3450a1;">
                <i class="fas fa-satellite-dish" style="font-size: 3rem; margin-bottom: 15px;"></i>
                <h3>Tracking Shuttle ${shuttle.routeId || shuttle.id || shuttle._id}</h3>
                <p>${shuttle.from} → ${shuttle.to}</p>
                <p>Status: ${shuttle.currentStatus}</p>
                <p style="margin-top: 20px; font-size: 0.9rem; color: #666;">
                    <i>Map integration would show live location here</i>
                </p>
            </div>
        `;
        
    } catch (err) {
        console.error('Tracking error:', err);
        alert('Failed to track shuttle');
    }
}

function showSuccessModal(title, message, isDanger = false) {
    const modal = document.getElementById("successModal");
    const titleEl = document.getElementById("successTitle");
    const textEl = document.getElementById("successText");
    const iconContainer = document.querySelector("#successModal .success-icon");
    const modalBox = document.querySelector("#successModal .modal-box");

    if (!modal) return; 

    // Reset styles
    if (modalBox) modalBox.classList.remove("danger-border");
    
    // FIX: Set text checkmark instead of looking for a non-existent <i> tag
    if (iconContainer) {
        iconContainer.innerHTML = isDanger ? '×' : '✓';
        iconContainer.style.background = isDanger ? '#dc3545' : '#4CAF50';
    }

    if (titleEl) titleEl.textContent = title;
    if (textEl) textEl.textContent = message;
    
    modal.classList.remove("hidden");
}
// ==============================
// DRIVER TAB SYSTEM
// ==============================
// ==============================
// DRIVER TAB SYSTEM (FIXED)
// ==============================
function initDriverTabs() {
  const links = document.querySelectorAll("nav a[data-section]");
  if (!links.length) return;

  // 1. Helper function to switch tabs
  function switchDriverTab(targetSectionId) {
    // Hide ALL sections first
    document.querySelectorAll(".section").forEach(sec => {
      sec.classList.remove("active-section");
      sec.style.display = "none"; // Force hide
    });

    // Show the TARGET section
    const targetEl = document.getElementById(targetSectionId);
    if (targetEl) {
      targetEl.classList.add("active-section");
      targetEl.style.display = "block"; // Force show
      // Scroll to top
      window.scrollTo(0, 0);
    }
  }

  // 2. Attach Click Listeners
  links.forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();

      // Update Nav Buttons
      links.forEach(l => l.classList.remove("nav-active"));
      link.classList.add("nav-active");

      // Switch the content
      const targetId = link.dataset.section;
      switchDriverTab(targetId);
    });
  });
  
  // 3. Load Default Tab (Home)
  const defaultLink = document.querySelector('nav a[data-section="home"]');
  if(defaultLink) {
    defaultLink.classList.add("nav-active");
    switchDriverTab("home");
  }
}

// Initialize success modal close button
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('successOkBtn')?.addEventListener('click', function() {
        document.getElementById('successModal').classList.add('hidden');
    });
});
// Add this at the very end of your script.js
document.addEventListener("DOMContentLoaded", () => {
    // If we just arrived at admin.html and there is a #hash in the URL
    if (PAGE === "admin" && window.location.hash) {
        const sectionId = window.location.hash.substring(1); // e.g., 'manageUsers'
        
        // Use your existing logic to show the section
        const link = document.querySelector(`nav a[data-section="${sectionId}"]`);
        if (link) {
            link.click(); // This triggers your initAdminTabs logic
        }
    }
});

// ===== USER NOTIFICATIONS =====
document.addEventListener("DOMContentLoaded", () => {
  const bell = document.getElementById("notificationBell");
  const dropdown = document.getElementById("notificationDropdown");
  const list = document.getElementById("notificationList");
  const badge = document.getElementById("notificationCount");

  if (!bell) return;

  const userId = localStorage.getItem("userId");
  if (!userId) return;

  async function loadNotifications() {
    const res = await fetch(`/api/notifications/${userId}`);
    const data = await res.json();

    const unread = data.filter(n => !n.isRead);
    badge.textContent = unread.length;
    badge.style.display = unread.length ? "inline-block" : "none";

    list.innerHTML = data.length
      ? data.map(n => `
          <div class="notification-item ${n.isRead ? "" : "unread"}">
            <strong>${n.title}</strong>
            <div>${n.message}</div>
          </div>
        `).join("")
      : `<div class="notification-item">No notifications</div>`;
  }

  loadNotifications();
  setInterval(loadNotifications, 15000);

  bell.addEventListener("click", async () => {
    dropdown.classList.toggle("hidden");
    await fetch(`/api/notifications/read/${userId}`, { method: "PUT" });
    loadNotifications();
  });
});
