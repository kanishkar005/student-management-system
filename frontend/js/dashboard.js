const tableBody = document.getElementById("studentsTableBody");
const recordCount = document.getElementById("recordCount");
const dashboardStatus = document.getElementById("dashboardStatus");
const refreshBtn = document.getElementById("refreshBtn");
const searchInput = document.getElementById("searchInput");

let allStudents = [];

function showStatus(message, type) {
  dashboardStatus.textContent = message;
  dashboardStatus.className = `status-message ${type}`;
  dashboardStatus.hidden = false;
}

function hideStatus() {
  dashboardStatus.hidden = true;
  dashboardStatus.textContent = "";
  dashboardStatus.className = "status-message";
}

function formatDate(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString();
}

function renderEmptyRow(message) {
  tableBody.innerHTML = "";
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 7;
  cell.className = "empty-state";
  cell.textContent = message;
  row.appendChild(cell);
  tableBody.appendChild(row);
}

function renderStudents(students) {
  const count = students.length;
  recordCount.textContent = `${count} ${count === 1 ? "Record" : "Records"}`;

  if (count === 0) {
    const hasFilter = searchInput.value.trim().length > 0;
    renderEmptyRow(
      hasFilter
        ? "No matching student records found."
        : "No students registered yet. Add the first student from the registration page."
    );
    return;
  }

  tableBody.innerHTML = "";

  students.forEach((student, index) => {
    const row = document.createElement("tr");

    // Supports existing MySQL columns (`name`, `phone`) as well as aliased names
    const studentName = student.name ?? student.student_name ?? "-";
    const phoneNumber = student.phone ?? student.phone_number ?? "-";

    // Using textContent prevents XSS if someone enters HTML characters
    const cells = [
      String(index + 1),
      studentName,
      student.register_number ?? "-",
      student.department ?? "-",
      student.email ?? "-",
      phoneNumber,
      formatDate(student.created_at),
    ];

    cells.forEach((value) => {
      const td = document.createElement("td");
      td.textContent = value;
      row.appendChild(td);
    });

    tableBody.appendChild(row);
  });
}

function applyFilter() {
  const query = searchInput.value.trim().toLowerCase();
  if (!query) {
    renderStudents(allStudents);
    return;
  }

  const filtered = allStudents.filter((student) =>
    [
      student.name ?? student.student_name ?? "",
      student.register_number ?? "",
      student.department ?? "",
      student.email ?? "",
      student.phone ?? student.phone_number ?? "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(query)
  );

  renderStudents(filtered);
}

async function fetchStudents() {
  hideStatus();
  refreshBtn.disabled = true;
  refreshBtn.textContent = "Loading...";
  renderEmptyRow("Loading student records...");

  try {
    const response = await fetch("/api/students");
    const result = await response.json();

    if (!response.ok || !result.success) {
      allStudents = [];
      renderEmptyRow("Could not load student records.");
      recordCount.textContent = "0 Records";
      showStatus(
        result.message || "Failed to fetch student records from the server.",
        "error"
      );
      return;
    }

    allStudents = Array.isArray(result.students) ? result.students : [];
    applyFilter();
  } catch (error) {
    console.error("Dashboard fetch error:", error);
    allStudents = [];
    renderEmptyRow("Unable to connect to the backend server.");
    recordCount.textContent = "0 Records";
    showStatus(
      "Could not reach the backend server. Make sure Node.js is running and try again.",
      "error"
    );
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.textContent = "Refresh";
  }
}

refreshBtn.addEventListener("click", fetchStudents);
searchInput.addEventListener("input", applyFilter);

// Load student records when the dashboard opens
fetchStudents();
