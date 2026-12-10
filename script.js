
// ========================================
// SMARTMESS - ROLE BASED LOGIN
// ========================================

const KEY = "smartmessRoleData";

const defaults = {
  students: [],
  bookings: [],
  menu: {
    Breakfast: "Poha, Bread and Tea",
    Lunch: "Rice, Dal and Vegetables",
    Dinner: "Roti, Paneer and Salad"
  },
  inventory: [],
  wasteRecords: [],
  feedback: []
};

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) {
      return {
        ...defaults,
        ...saved,
        menu: { ...defaults.menu, ...(saved.menu || {}) }
      };
    }
  } catch (error) {
    console.error("Storage error:", error);
  }
  return JSON.parse(JSON.stringify(defaults));
}

let data = loadData();
let currentUser = null;

function saveData() {
  localStorage.setItem(KEY, JSON.stringify(data));
  refreshAll();
}

function today() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().split("T")[0];
}

function showMessage(id, text) {
  document.getElementById(id).textContent = text;
}

function formatDate(date) {
  return new Date(date + "T00:00:00").toLocaleDateString();
}

// ========================================
// LOGIN
// ========================================

document.getElementById("loginForm").addEventListener("submit", event => {
  event.preventDefault();

  const id = document.getElementById("loginId").value.trim().toUpperCase();
  const name = document.getElementById("loginName").value.trim();

  const studentPattern = /^S\d{5}$/;
  const managerPattern = /^M\d{5}$/;

  if (studentPattern.test(id)) {
    if (!name) {
      showMessage("loginMessage", "Please enter your student name.");
      return;
    }

    let student = data.students.find(s => s.id === id);

    if (!student) {
      student = { id, name };
      data.students.push(student);
      localStorage.setItem(KEY, JSON.stringify(data));
    } else if (student.name.toLowerCase() !== name.toLowerCase()) {
      showMessage("loginMessage", "Student name does not match this ID.");
      return;
    }

    currentUser = {
      role: "student",
      id: student.id,
      name: student.name
    };

    openStudentPortal();
    return;
  }

  if (managerPattern.test(id)) {
    currentUser = {
      role: "manager",
      id: id
    };

    openManagerPortal();
    return;
  }

  showMessage(
    "loginMessage",
    "Invalid ID. Student: S12345 | Manager: M12345"
  );
});

// ========================================
// PORTAL ACCESS
// ========================================

function openStudentPortal() {
  document.getElementById("loginPage").classList.add("hidden");
  document.getElementById("managerPortal").classList.add("hidden");
  document.getElementById("studentPortal").classList.remove("hidden");

  document.getElementById("studentWelcome").textContent =
    currentUser.name + " (" + currentUser.id + ")";

  document.getElementById("studentHeading").textContent =
    currentUser.name;

  document.getElementById("bookingDate").min = today();
  document.getElementById("bookingDate").value = today();

  refreshAll();
}

function openManagerPortal() {
  document.getElementById("loginPage").classList.add("hidden");
  document.getElementById("studentPortal").classList.add("hidden");
  document.getElementById("managerPortal").classList.remove("hidden");

  document.getElementById("managerWelcome").textContent = currentUser.id;

  document.getElementById("demandDate").value = today();
  document.getElementById("wasteDate").value = today();

  refreshAll();
}

function logout() {
  currentUser = null;

  document.getElementById("studentPortal").classList.add("hidden");
  document.getElementById("managerPortal").classList.add("hidden");
  document.getElementById("loginPage").classList.remove("hidden");

  document.getElementById("loginForm").reset();
  showMessage("loginMessage", "");
}

// ========================================
// ROLE-SPECIFIC TAB NAVIGATION
// ========================================

document.querySelectorAll(".tabs").forEach(nav => {
  nav.querySelectorAll(".tab").forEach(button => {
    button.addEventListener("click", () => {
      const parent = nav.parentElement;

      parent.querySelectorAll(".tab").forEach(tab =>
        tab.classList.remove("active")
      );

      parent.querySelectorAll(".page").forEach(page =>
        page.classList.remove("active")
      );

      button.classList.add("active");
      document.getElementById(button.dataset.tab).classList.add("active");

      refreshAll();
    });
  });
});

// ========================================
// STUDENT MEAL BOOKING
// ========================================

document.getElementById("bookingForm").addEventListener("submit", event => {
  event.preventDefault();

  if (currentUser?.role !== "student") return;

  const date = document.getElementById("bookingDate").value;
  const meal = document.getElementById("bookingMeal").value;

  if (!date || !meal || date < today()) {
    showMessage("bookingMessage", "Please select a valid future or current date.");
    return;
  }

  const duplicate = data.bookings.some(b =>
    b.studentId === currentUser.id &&
    b.date === date &&
    b.meal === meal
  );

  if (duplicate) {
    showMessage("bookingMessage", "You have already booked this meal.");
    return;
  }

  data.bookings.push({
    studentId: currentUser.id,
    date,
    meal
  });

  event.target.reset();
  document.getElementById("bookingDate").value = today();

  saveData();
  showMessage("bookingMessage", "Meal booked successfully!");
});

function renderMyBookings() {
  const tbody = document.getElementById("myBookings");
  tbody.innerHTML = "";

  const bookings = data.bookings
    .map((booking, index) => ({ ...booking, index }))
    .filter(b => b.studentId === currentUser?.id);

  if (!bookings.length) {
    tbody.innerHTML = "<tr><td colspan='3'>No bookings yet.</td></tr>";
    return;
  }

  bookings.forEach(booking => {
    const row = document.createElement("tr");

    const dateCell = document.createElement("td");
    dateCell.textContent = formatDate(booking.date);

    const mealCell = document.createElement("td");
    mealCell.textContent = booking.meal;

    const actionCell = document.createElement("td");
    const button = document.createElement("button");

    button.textContent = "Cancel";
    button.className = "danger";

    const recorded = data.wasteRecords.some(r =>
      r.date === booking.date && r.meal === booking.meal
    );

    button.disabled = booking.date < today() || recorded;

    button.addEventListener("click", () => {
      if (confirm("Cancel this booking?")) {
        data.bookings.splice(booking.index, 1);
        saveData();
      }
    });

    actionCell.appendChild(button);
    row.append(dateCell, mealCell, actionCell);
    tbody.appendChild(row);
  });
}

// ========================================
// WEEKLY MENU
// ========================================

function renderMenu() {
  ["menuDisplay", "managerMenuDisplay"].forEach(id => {
    const container = document.getElementById(id);
    container.innerHTML = "";

    Object.entries(data.menu).forEach(([meal, description]) => {
      const card = document.createElement("div");
      card.className = "menu-card";

      const title = document.createElement("strong");
      title.textContent = meal;

      const text = document.createElement("p");
      text.textContent = description;

      card.append(title, text);
      container.appendChild(card);
    });
  });
}

document.getElementById("menuForm").addEventListener("submit", event => {
  event.preventDefault();
  if (currentUser?.role !== "manager") return;

  const meal = document.getElementById("menuMeal").value;
  const description = document.getElementById("menuText").value.trim();

  if (!description) return;

  data.menu[meal] = description;
  event.target.reset();

  saveData();
  showMessage("menuMessage", "Menu updated successfully!");
});

// ========================================
// STUDENT FEEDBACK
// ========================================

document.getElementById("feedbackForm").addEventListener("submit", event => {
  event.preventDefault();
  if (currentUser?.role !== "student") return;

  const meal = document.getElementById("feedbackMeal").value;
  const rating = Number(document.getElementById("rating").value);
  const comment = document.getElementById("feedbackText").value.trim();

  if (!meal || !rating || !comment) return;

  data.feedback.push({
    studentId: currentUser.id,
    name: currentUser.name,
    meal,
    rating,
    comment,
    date: today()
  });

  event.target.reset();
  saveData();
  showMessage("feedbackMessage", "Thank you for your feedback!");
});

function renderFeedback() {
  const container = document.getElementById("feedbackList");
  container.innerHTML = "";

  if (!data.feedback.length) {
    container.textContent = "No feedback available.";
    return;
  }

  [...data.feedback].reverse().forEach(item => {
    const card = document.createElement("div");
    card.className = "feedback-item";

    const details = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = `${item.name} - ${item.meal} - ${"★".repeat(item.rating)}`;

    const comment = document.createElement("p");
    comment.textContent = item.comment;

    const date = document.createElement("small");
    date.textContent = formatDate(item.date);

    details.append(title, comment, date);
    card.appendChild(details);
    container.appendChild(card);
  });
}

// ========================================
// MANAGER DASHBOARD
// ========================================

function renderManager() {
  document.getElementById("totalStudents").textContent =
    data.students.length;

  document.getElementById("totalBookings").textContent =
    data.bookings.length;

  document.getElementById("totalRecords").textContent =
    data.wasteRecords.length;

  const waste = data.wasteRecords.reduce(
    (sum, r) => sum + Number(r.waste), 0
  );

  document.getElementById("totalWaste").textContent =
    waste.toFixed(1) + " kg";

  const tbody = document.getElementById("allBookings");
  tbody.innerHTML = "";

  data.bookings.forEach(b => {
    const student = data.students.find(s => s.id === b.studentId);
    const row = document.createElement("tr");

    [student?.name || "Unknown", b.studentId, formatDate(b.date), b.meal]
      .forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      });

    tbody.appendChild(row);
  });

  if (!data.bookings.length) {
    tbody.innerHTML = "<tr><td colspan='4'>No bookings available.</td></tr>";
  }

  renderDemand();
}

function renderDemand() {
  const date = document.getElementById("demandDate").value;
  const buffer = Math.min(50, Math.max(0,
    Number(document.getElementById("bufferInput").value) || 0
  ));

  const container = document.getElementById("demandResults");
  container.innerHTML = "";

  ["Breakfast", "Lunch", "Dinner"].forEach(meal => {
    const count = data.bookings.filter(b =>
      b.date === date && b.meal === meal
    ).length;

    const portions = Math.ceil(count * (1 + buffer / 100));

    const card = document.createElement("div");
    card.className = "menu-card";

    const title = document.createElement("strong");
    title.textContent = meal;

    const total = document.createElement("h2");
    total.textContent = portions + " portions";

    const detail = document.createElement("p");
    detail.textContent = `${count} bookings + ${buffer}% buffer`;

    card.append(title, total, detail);
    container.appendChild(card);
  });
}

document.getElementById("demandDate").addEventListener("change", renderDemand);
document.getElementById("bufferInput").addEventListener("input", renderDemand);

// ========================================
// INVENTORY
// ========================================

document.getElementById("inventoryForm").addEventListener("submit", event => {
  event.preventDefault();
  if (currentUser?.role !== "manager") return;

  const name = document.getElementById("ingredientName").value.trim();
  const quantity = Number(document.getElementById("ingredientQuantity").value);
  const unit = document.getElementById("ingredientUnit").value.trim();
  const minimum = Number(document.getElementById("ingredientMinimum").value);

  if (!name || !unit || quantity < 0 || minimum < 0) return;

  const existing = data.inventory.find(i =>
    i.name.toLowerCase() === name.toLowerCase()
  );

  if (existing) {
    existing.quantity = quantity;
    existing.unit = unit;
    existing.minimum = minimum;
  } else {
    data.inventory.push({ name, quantity, unit, minimum });
  }

  event.target.reset();
  saveData();
  showMessage("inventoryMessage", "Inventory updated!");
});

function renderInventory() {
  const container = document.getElementById("inventoryList");
  container.innerHTML = "";

  if (!data.inventory.length) {
    container.textContent = "No ingredients added.";
    return;
  }

  data.inventory.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "stock-item";

    const details = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = item.name;

    const amount = document.createElement("p");
    amount.textContent = `${item.quantity} ${item.unit}`;

    const status = document.createElement("p");
    status.className = item.quantity <= item.minimum ? "low-stock" : "good-stock";
    status.textContent = item.quantity <= item.minimum ? "Low Stock" : "Available";

    details.append(title, amount, status);

    const remove = document.createElement("button");
    remove.className = "danger";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => {
      data.inventory.splice(index, 1);
      saveData();
    });

    row.append(details, remove);
    container.appendChild(row);
  });
}

// ========================================
// FOOD WASTE
// ========================================

document.getElementById("wasteForm").addEventListener("submit", event => {
  event.preventDefault();
  if (currentUser?.role !== "manager") return;

  const date = document.getElementById("wasteDate").value;
  const meal = document.getElementById("wasteMeal").value;
  const attendance = Number(document.getElementById("actualAttendance").value);
  const waste = Number(document.getElementById("leftoverKg").value);

  if (!date || !meal || date > today() || attendance < 0 || waste < 0) {
    showMessage("wasteMessage", "Enter valid meal record details.");
    return;
  }

  const duplicate = data.wasteRecords.some(r =>
    r.date === date && r.meal === meal
  );

  if (duplicate) {
    showMessage("wasteMessage", "This meal record already exists.");
    return;
  }

  data.wasteRecords.push({ date, meal, attendance, waste });

  event.target.reset();
  document.getElementById("wasteDate").value = today();

  saveData();
  showMessage("wasteMessage", "Meal record saved!");
});

function renderWasteRecords() {
  const tbody = document.getElementById("mealRecords");
  tbody.innerHTML = "";

  if (!data.wasteRecords.length) {
    tbody.innerHTML = "<tr><td colspan='4'>No records yet.</td></tr>";
    return;
  }

  data.wasteRecords.forEach(r => {
    const row = document.createElement("tr");

    [formatDate(r.date), r.meal, r.attendance, r.waste + " kg"]
      .forEach(value => {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      });

    tbody.appendChild(row);
  });
}

// ========================================
// ANALYTICS AND COST ESTIMATE
// ========================================

function renderAnalytics() {
  const waste = data.wasteRecords.reduce(
    (sum, r) => sum + Number(r.waste), 0
  );

  document.getElementById("analyticsWaste").textContent =
    waste.toFixed(1) + " kg";

  calculateCost();
}

function calculateCost() {
  const waste = data.wasteRecords.reduce(
    (sum, r) => sum + Number(r.waste), 0
  );

  const cost = Math.max(0,
    Number(document.getElementById("costPerKg").value) || 0
  );

  document.getElementById("estimatedCost").textContent =
    "₹" + (waste * cost).toFixed(2);
}

document.getElementById("costPerKg").addEventListener("input", calculateCost);

// ========================================
// CSV REPORTS
// ========================================

function downloadCSV(filename, rows) {
  if (!rows.length) {
    alert("No data available.");
    return;
  }

  const csv = rows.map(row =>
    row.map(value =>
      '"' + String(value ?? "").replace(/"/g, '""') + '"'
    ).join(",")
  ).join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
}

document.getElementById("exportBookings").addEventListener("click", () => {
  const rows = [["Student Name", "Student ID", "Date", "Meal"]];

  data.bookings.forEach(b => {
    const student = data.students.find(s => s.id === b.studentId);
    rows.push([student?.name || "Unknown", b.studentId, b.date, b.meal]);
  });

  downloadCSV("SmartMess_Bookings.csv", rows);
});

document.getElementById("exportWaste").addEventListener("click", () => {
  const rows = [["Date", "Meal", "Attendance", "Waste (kg)"]];

  data.wasteRecords.forEach(r => {
    rows.push([r.date, r.meal, r.attendance, r.waste]);
  });

  downloadCSV("SmartMess_Waste.csv", rows);
});

// ========================================
// REFRESH
// ========================================

function refreshAll() {
  renderMenu();

  if (currentUser?.role === "student") {
    renderMyBookings();
  }

  if (currentUser?.role === "manager") {
    renderManager();
    renderInventory();
    renderWasteRecords();
    renderFeedback();
    renderAnalytics();
  }
}

refreshAll();
