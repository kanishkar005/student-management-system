const viewContainer = document.getElementById("viewContainer");
const dashboardStatus = document.getElementById("dashboardStatus");
const refreshBtn = document.getElementById("refreshBtn");
const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");
const dbStatusBadge = document.getElementById("dbStatusBadge");
const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");
const menuToggle = document.getElementById("menuToggle");

let allStudents = [];
let departmentsData = [];
let dashboardStats = null;
let healthState = { status: "checking", database: "unknown" };

// Filtered students when clicking a department card
let selectedDepartment = "";
let departmentStudents = [];
let isDepartmentLoading = false;

// Profile state
let activeProfileId = null;
let activeProfileData = null;
let activeProfileTab = "personal";
let isProfileLoading = false;

// Table state for All Students view
const tableState = {
  search: "",
  department: "",
  sortBy: "newest",
  page: 1,
  pageSize: 10,
};

const SECTION_META = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Live overview from your MySQL student_db database",
  },
  students: {
    title: "All Students",
    subtitle: "Search, filter, sort, and view student profiles",
  },
  departments: {
    title: "Departments",
    subtitle: "Click any department to view its students from MySQL",
  },
  profile: {
    title: "Student Profile",
    subtitle: "Personal, academic, attendance, and campus details",
  },
  attendance: {
    title: "Attendance",
    subtitle: "Daily attendance tracking module",
  },
  leave: {
    title: "Leave Management",
    subtitle: "Student leave requests and approvals",
  },
  od: {
    title: "On-Duty (OD)",
    subtitle: "Official academic and event On-Duty records",
  },
  marks: {
    title: "Academic Marks",
    subtitle: "CA and semester examination marks",
  },
  activities: {
    title: "Activities & NCC/NSS",
    subtitle: "Clubs, NSS, NCC, and co-curricular participation",
  },
  sports: {
    title: "Sports & Achievements",
    subtitle: "Tournaments, medals, and student honors",
  },
  placements: {
    title: "Internships & Placements",
    subtitle: "Career training, internships, and placement drives",
  },
  reports: {
    title: "Reports",
    subtitle: "Export and review live student summaries",
  },
  settings: {
    title: "Settings",
    subtitle: "Backend API and MySQL database connection status",
  },
};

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

function closeMobileSidebar() {
  sidebar.classList.remove("open");
  sidebarBackdrop.classList.remove("open");
}

if (menuToggle && sidebar && sidebarBackdrop) {
  menuToggle.addEventListener("click", () => {
    sidebar.classList.toggle("open");
    sidebarBackdrop.classList.toggle("open");
  });
  sidebarBackdrop.addEventListener("click", closeMobileSidebar);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function getStudentName(s) {
  return s.name ?? s.student_name ?? "-";
}

function getStudentPhone(s) {
  return s.phone ?? s.phone_number ?? "-";
}

function inferAcademicYear(registerNumber) {
  const match = String(registerNumber || "").match(/(20\d{2})/);
  if (!match) return "Not Set";
  const batchYear = Number(match[1]);
  const currentYear = new Date().getFullYear();
  const diff = currentYear - batchYear + 1;
  if (diff <= 1) return "1st Year";
  if (diff === 2) return "2nd Year";
  if (diff === 3) return "3rd Year";
  if (diff >= 4) return "4th Year";
  return "Not Set";
}

function getCurrentSectionFromHash() {
  const raw = window.location.hash.replace(/^#/, "");
  if (!raw) return "dashboard";
  if (raw.startsWith("profile:")) {
    const id = Number(raw.split(":")[1]);
    if (id !== activeProfileId) {
      activeProfileId = id;
      activeProfileData = null;
      loadStudentProfile(id);
    }
    return "profile";
  }
  if (raw.startsWith("departments:")) {
    const dept = decodeURIComponent(raw.slice("departments:".length));
    if (dept !== selectedDepartment) {
      selectedDepartment = dept;
      loadStudentsByDepartment(dept);
    }
    return "departments";
  }
  if (SECTION_META[raw]) return raw;
  return "dashboard";
}

function navigateTo(hash) {
  window.location.hash = hash;
}

function updateActiveNav(section) {
  const targetSection = section === "profile" ? "students" : section;
  document.querySelectorAll(".sidebar-link[data-section]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.section === targetSection);
  });
  const meta = SECTION_META[section] || SECTION_META.dashboard;
  pageTitle.textContent = meta.title;
  pageSubtitle.textContent = meta.subtitle;
}

function renderStatCard(label, value, note, iconChar, accentClass = "") {
  const card = el("div", `stat-card ${accentClass}`.trim());
  const left = el("div");
  left.appendChild(el("div", "stat-label", label));
  left.appendChild(el("div", "stat-value", value));
  left.appendChild(el("div", "stat-note", note));
  const icon = el("div", "stat-icon", iconChar);
  card.appendChild(left);
  card.appendChild(icon);
  return card;
}

function renderStudentTable(students, emptyMsg) {
  const wrapper = el("div", "table-wrapper");
  const table = el("table", "students-table");
  const thead = el("thead");
  const headRow = el("tr");
  [
    "Register Number",
    "Student Name",
    "Department",
    "Academic Year",
    "Attendance %",
    "Academic Status",
    "Action",
  ].forEach((h) => headRow.appendChild(el("th", "", h)));
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = el("tbody");
  if (students.length === 0) {
    const emptyRow = el("tr");
    const td = el("td", "empty-state", emptyMsg);
    td.colSpan = 7;
    emptyRow.appendChild(td);
    tbody.appendChild(emptyRow);
  } else {
    students.forEach((student) => {
      const tr = el("tr");
      tr.appendChild(el("td", "", student.register_number || "-"));
      tr.appendChild(el("td", "", getStudentName(student)));
      tr.appendChild(el("td", "", student.department || "-"));
      tr.appendChild(el("td", "", inferAcademicYear(student.register_number)));

      const attTd = el("td");
      attTd.appendChild(el("span", "badge muted", "Not Recorded"));
      tr.appendChild(attTd);

      const statusTd = el("td");
      statusTd.appendChild(el("span", "badge success", "Active"));
      tr.appendChild(statusTd);

      const actionTd = el("td");
      const viewBtn = el("button", "btn btn-secondary btn-sm", "View Profile");
      viewBtn.type = "button";
      viewBtn.addEventListener("click", () =>
        navigateTo(`profile:${student.id}`)
      );
      actionTd.appendChild(viewBtn);
      tr.appendChild(actionTd);

      tbody.appendChild(tr);
    });
  }
  table.appendChild(tbody);
  wrapper.appendChild(table);
  return wrapper;
}

function renderDashboardView() {
  const statsData = dashboardStats?.stats || {};
  const recentList = dashboardStats?.recent_students || allStudents.slice(0, 5);
  const depts = departmentsData;

  const layout = el("div", "dashboard-layout-with-aside");
  const mainCol = el("div", "dashboard-main-col");

  // 1. Six Requested Summary Cards
  const statsGrid = el("div", "stats-grid");
  statsGrid.appendChild(
    renderStatCard(
      "Total Students",
      statsData.total_students ?? allStudents.length,
      "Live count from MySQL students table",
      "🎓",
      "accent-blue"
    )
  );
  statsGrid.appendChild(
    renderStatCard(
      "Total Departments",
      statsData.total_departments ?? depts.filter((d) => d.student_count > 0).length,
      "Active departments in database",
      "🏫",
      "accent-lavender"
    )
  );
  statsGrid.appendChild(
    renderStatCard(
      "Today's Attendance",
      statsData.todays_attendance ?? "—",
      "No attendance table in student_db yet",
      "📅"
    )
  );
  statsGrid.appendChild(
    renderStatCard(
      "Pending Leave Requests",
      statsData.pending_leave_requests ?? "—",
      "No leave table in student_db yet",
      "📝"
    )
  );
  statsGrid.appendChild(
    renderStatCard(
      "Pending OD Requests",
      statsData.pending_od_requests ?? "—",
      "No OD table in student_db yet",
      "📄"
    )
  );
  statsGrid.appendChild(
    renderStatCard(
      "Active Academic Year",
      statsData.active_academic_year || "2026-27",
      "Current college academic session",
      "🗓️",
      "accent-blue"
    )
  );
  mainCol.appendChild(statsGrid);

  // 2. Department Overview (8 requested cards, clickable to filter real students)
  const deptCard = el("section", "card");
  const deptHeader = el("div", "card-header");
  const deptBox = el("div");
  deptBox.appendChild(el("h2", "card-title", "Department Overview"));
  deptBox.appendChild(
    el(
      "p",
      "card-desc",
      "Click any department card to filter and view only its students from MySQL"
    )
  );
  deptHeader.appendChild(deptBox);
  if (selectedDepartment) {
    const clearBtn = el("button", "btn btn-secondary btn-sm", "Clear Filter");
    clearBtn.type = "button";
    clearBtn.addEventListener("click", () => {
      selectedDepartment = "";
      departmentStudents = [];
      renderDashboardView();
    });
    deptHeader.appendChild(clearBtn);
  }
  deptCard.appendChild(deptHeader);

  const deptGrid = el("div", "dept-grid");
  depts.forEach((dept) => {
    const card = el(
      "div",
      `dept-card ${selectedDepartment === dept.name ? "active" : ""}`.trim()
    );
    card.appendChild(el("div", "list-primary", dept.name));
    card.appendChild(el("div", "list-secondary", dept.full_name));
    card.appendChild(
      el(
        "span",
        "badge",
        `${dept.student_count} ${
          dept.student_count === 1 ? "Student" : "Students"
        }`
      )
    );
    card.addEventListener("click", () => {
      selectedDepartment = dept.name;
      loadStudentsByDepartment(dept.name);
    });
    deptGrid.appendChild(card);
  });
  deptCard.appendChild(deptGrid);

  if (selectedDepartment) {
    const filteredBox = el("div");
    filteredBox.style.marginTop = "1.25rem";
    const subHeader = el("div", "card-header");
    subHeader.appendChild(
      el("h3", "card-title", `${selectedDepartment} Students (Filtered from MySQL)`)
    );
    filteredBox.appendChild(subHeader);

    if (isDepartmentLoading) {
      filteredBox.appendChild(
        el("p", "empty-state", `Loading ${selectedDepartment} students...`)
      );
    } else {
      filteredBox.appendChild(
        renderStudentTable(
          departmentStudents,
          `No students registered in ${selectedDepartment} yet.`
        )
      );
    }
    deptCard.appendChild(filteredBox);
  }
  mainCol.appendChild(deptCard);

  // 3. Recent Student Records + Academic Overview
  const midGrid = el("div", "dashboard-grid");

  // Recent Student Records
  const recentCard = el("section", "card");
  const recentHeader = el("div", "card-header");
  const recentBox = el("div");
  recentBox.appendChild(el("h2", "card-title", "Recent Student Records"));
  recentBox.appendChild(
    el("p", "card-desc", "Latest students saved in student_db.students")
  );
  recentHeader.appendChild(recentBox);
  const allBtn = el("button", "btn btn-secondary btn-sm", "View All");
  allBtn.type = "button";
  allBtn.addEventListener("click", () => navigateTo("students"));
  recentHeader.appendChild(allBtn);
  recentCard.appendChild(recentHeader);

  if (recentList.length === 0) {
    recentCard.appendChild(
      el("p", "empty-state", "No student records in MySQL yet.")
    );
  } else {
    const list = el("ul", "simple-list");
    recentList.forEach((s) => {
      const item = el("li", "simple-list-item");
      const info = el("div");
      info.appendChild(el("div", "list-primary", getStudentName(s)));
      info.appendChild(
        el(
          "div",
          "list-secondary",
          `${s.register_number || "-"} • ${s.department || "-"}`
        )
      );
      const btn = el("button", "btn btn-secondary btn-sm", "Profile");
      btn.type = "button";
      btn.addEventListener("click", () => navigateTo(`profile:${s.id}`));
      item.appendChild(info);
      item.appendChild(btn);
      list.appendChild(item);
    });
    recentCard.appendChild(list);
  }
  midGrid.appendChild(recentCard);

  // Academic Overview (CA marks, semester performance, attendance trends)
  const acadCard = el("section", "card");
  const acadHeader = el("div", "card-header");
  const acadBox = el("div");
  acadBox.appendChild(el("h2", "card-title", "Academic Overview"));
  acadBox.appendChild(
    el("p", "card-desc", "CA marks, semester performance & attendance trends")
  );
  acadHeader.appendChild(acadBox);
  acadCard.appendChild(acadHeader);

  const acadGrid = el("div", "detail-grid");
  [
    ["CA Marks Average", "Not Recorded (needs marks table)"],
    ["Semester Performance", "Not Recorded (needs marks table)"],
    ["Attendance Trend", "Not Recorded (needs attendance table)"],
    [
      "Active MySQL Tables",
      (dashboardStats?.available_tables || ["students"]).join(", "),
    ],
  ].forEach(([lbl, val]) => {
    const item = el("div", "detail-item");
    item.appendChild(el("div", "detail-label", lbl));
    item.appendChild(el("div", "detail-value", val));
    acadGrid.appendChild(item);
  });
  acadCard.appendChild(acadGrid);
  midGrid.appendChild(acadCard);
  mainCol.appendChild(midGrid);

  layout.appendChild(mainCol);

  // 4. Optional Right-Side Recent Activities Panel
  const aside = el("aside", "card activity-aside");
  const asideHeader = el("div", "card-header");
  const asideBox = el("div");
  asideBox.appendChild(el("h2", "card-title", "Recent Activities"));
  asideBox.appendChild(
    el("p", "card-desc", "Registrations, attendance, leave, OD & achievements")
  );
  asideHeader.appendChild(asideBox);
  aside.appendChild(asideHeader);

  const feed = el("div", "simple-list");
  recentList.slice(0, 4).forEach((s) => {
    const item = el("div", "activity-item");
    item.appendChild(el("span", "activity-dot"));
    const body = el("div");
    body.appendChild(
      el("div", "list-primary", `Registered: ${getStudentName(s)}`)
    );
    body.appendChild(
      el(
        "div",
        "list-secondary",
        `${s.register_number || "-"} • ${s.department || "-"}`
      )
    );
    item.appendChild(body);
    feed.appendChild(item);
  });

  [
    ["Attendance Updates", "Awaiting attendance table in MySQL"],
    ["Leave & OD Requests", "Awaiting leave/OD tables in MySQL"],
    ["Achievements & Clubs", "Awaiting activities table in MySQL"],
  ].forEach(([title, note]) => {
    const item = el("div", "activity-item");
    item.appendChild(el("span", "activity-dot"));
    const body = el("div");
    body.appendChild(el("div", "list-primary", title));
    body.appendChild(el("div", "list-secondary", note));
    item.appendChild(body);
    feed.appendChild(item);
  });

  aside.appendChild(feed);
  layout.appendChild(aside);

  viewContainer.innerHTML = "";
  viewContainer.appendChild(layout);
}

function getFilteredSortedStudents() {
  const query = tableState.search.trim().toLowerCase();
  let list = allStudents.filter((s) => {
    if (tableState.department && s.department !== tableState.department) {
      return false;
    }
    if (!query) return true;
    return [
      getStudentName(s),
      s.register_number,
      s.department,
      s.email,
      getStudentPhone(s),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  if (tableState.sortBy === "name_asc") {
    list = [...list].sort((a, b) =>
      getStudentName(a).localeCompare(getStudentName(b))
    );
  } else if (tableState.sortBy === "reg_asc") {
    list = [...list].sort((a, b) =>
      String(a.register_number || "").localeCompare(
        String(b.register_number || "")
      )
    );
  } else if (tableState.sortBy === "dept_asc") {
    list = [...list].sort((a, b) =>
      String(a.department || "").localeCompare(String(b.department || ""))
    );
  }
  return list;
}

function renderStudentsView() {
  const card = el("section", "card");
  const header = el("div", "card-header");
  const titleBox = el("div");
  titleBox.appendChild(el("h2", "card-title", "Student Directory"));
  titleBox.appendChild(
    el("p", "card-desc", "Live records from student_db.students")
  );
  header.appendChild(titleBox);
  header.appendChild(el("span", "badge", `${allStudents.length} Total`));
  card.appendChild(header);

  const toolbar = el("div", "table-toolbar");

  const searchInput = el("input", "control-input");
  searchInput.type = "search";
  searchInput.placeholder =
    "Search by name, register number, department, or email...";
  searchInput.value = tableState.search;
  searchInput.addEventListener("input", (e) => {
    tableState.search = e.target.value;
    tableState.page = 1;
    renderStudentsView();
  });
  toolbar.appendChild(searchInput);

  const deptSelect = el("select", "control-select");
  deptSelect.appendChild(el("option", "", "All Departments (DB)")).value = "";
  const uniqueDepts = Array.from(
    new Set(allStudents.map((s) => s.department).filter(Boolean))
  ).sort();
  uniqueDepts.forEach((d) => {
    const opt = el("option", "", d);
    opt.value = d;
    deptSelect.appendChild(opt);
  });
  deptSelect.value = tableState.department;
  deptSelect.addEventListener("change", (e) => {
    tableState.department = e.target.value;
    tableState.page = 1;
    renderStudentsView();
  });
  toolbar.appendChild(deptSelect);

  const sortSelect = el("select", "control-select");
  [
    ["newest", "Sort: Newest First"],
    ["name_asc", "Sort: Name (A–Z)"],
    ["reg_asc", "Sort: Register Number"],
    ["dept_asc", "Sort: Department"],
  ].forEach(([val, label]) => {
    const opt = el("option", "", label);
    opt.value = val;
    sortSelect.appendChild(opt);
  });
  sortSelect.value = tableState.sortBy;
  sortSelect.addEventListener("change", (e) => {
    tableState.sortBy = e.target.value;
    tableState.page = 1;
    renderStudentsView();
  });
  toolbar.appendChild(sortSelect);

  const sizeSelect = el("select", "control-select");
  [5, 10, 25].forEach((size) => {
    const opt = el("option", "", `${size} / page`);
    opt.value = String(size);
    sizeSelect.appendChild(opt);
  });
  sizeSelect.value = String(tableState.pageSize);
  sizeSelect.addEventListener("change", (e) => {
    tableState.pageSize = Number(e.target.value);
    tableState.page = 1;
    renderStudentsView();
  });
  toolbar.appendChild(sizeSelect);
  card.appendChild(toolbar);

  const filtered = getFilteredSortedStudents();
  const totalPages = Math.max(1, Math.ceil(filtered.length / tableState.pageSize));
  if (tableState.page > totalPages) tableState.page = totalPages;
  const startIdx = (tableState.page - 1) * tableState.pageSize;
  const pageRows = filtered.slice(startIdx, startIdx + tableState.pageSize);

  card.appendChild(
    renderStudentTable(
      pageRows,
      allStudents.length === 0
        ? "No students registered yet. Click '+ Register Student' to add one."
        : "No students match your current search or department filter."
    )
  );

  const pagBar = el("div", "pagination-bar");
  const showingText =
    filtered.length === 0
      ? "Showing 0 of 0 students"
      : `Showing ${startIdx + 1}–${Math.min(
          startIdx + pageRows.length,
          filtered.length
        )} of ${filtered.length} students`;
  pagBar.appendChild(el("span", "", showingText));

  const pagControls = el("div", "pagination-controls");
  const prevBtn = el("button", "btn btn-secondary btn-sm", "Previous");
  prevBtn.type = "button";
  prevBtn.disabled = tableState.page <= 1;
  prevBtn.addEventListener("click", () => {
    tableState.page -= 1;
    renderStudentsView();
  });

  const pageLabel = el("span", "", `Page ${tableState.page} of ${totalPages}`);

  const nextBtn = el("button", "btn btn-secondary btn-sm", "Next");
  nextBtn.type = "button";
  nextBtn.disabled = tableState.page >= totalPages;
  nextBtn.addEventListener("click", () => {
    tableState.page += 1;
    renderStudentsView();
  });

  pagControls.appendChild(prevBtn);
  pagControls.appendChild(pageLabel);
  pagControls.appendChild(nextBtn);
  pagBar.appendChild(pagControls);
  card.appendChild(pagBar);

  viewContainer.innerHTML = "";
  viewContainer.appendChild(card);
}

function renderDepartmentsView() {
  const frag = document.createDocumentFragment();

  const headerCard = el("section", "card");
  headerCard.style.marginBottom = "1.25rem";
  const header = el("div", "card-header");
  const titleBox = el("div");
  titleBox.appendChild(el("h2", "card-title", "College Departments"));
  titleBox.appendChild(
    el(
      "p",
      "card-desc",
      "Select a department to query and display only its students from MySQL"
    )
  );
  header.appendChild(titleBox);
  if (selectedDepartment) {
    const clearBtn = el("button", "btn btn-secondary btn-sm", "Clear Filter");
    clearBtn.type = "button";
    clearBtn.addEventListener("click", () => {
      selectedDepartment = "";
      departmentStudents = [];
      navigateTo("departments");
    });
    header.appendChild(clearBtn);
  }
  headerCard.appendChild(header);

  const grid = el("div", "dept-grid");
  departmentsData.forEach((dept) => {
    const card = el(
      "div",
      `dept-card ${selectedDepartment === dept.name ? "active" : ""}`.trim()
    );
    card.appendChild(el("div", "list-primary", dept.name));
    card.appendChild(el("div", "list-secondary", dept.full_name));
    card.appendChild(
      el(
        "span",
        "badge",
        `${dept.student_count} ${
          dept.student_count === 1 ? "Student" : "Students"
        }`
      )
    );
    card.addEventListener("click", () => {
      navigateTo(`departments:${encodeURIComponent(dept.name)}`);
    });
    grid.appendChild(card);
  });
  headerCard.appendChild(grid);
  frag.appendChild(headerCard);

  if (selectedDepartment) {
    const listCard = el("section", "card");
    const listHeader = el("div", "card-header");
    const box = el("div");
    box.appendChild(
      el("h2", "card-title", `${selectedDepartment} — Filtered Students`)
    );
    box.appendChild(
      el(
        "p",
        "card-desc",
        isDepartmentLoading
          ? "Loading from MySQL..."
          : `${departmentStudents.length} student(s) returned by GET /api/students?department=${selectedDepartment}`
      )
    );
    listHeader.appendChild(box);
    listCard.appendChild(listHeader);

    if (isDepartmentLoading) {
      listCard.appendChild(
        el("p", "empty-state", `Fetching ${selectedDepartment} records...`)
      );
    } else {
      listCard.appendChild(
        renderStudentTable(
          departmentStudents,
          `No students registered in ${selectedDepartment} yet.`
        )
      );
    }
    frag.appendChild(listCard);
  }

  viewContainer.innerHTML = "";
  viewContainer.appendChild(frag);
}

function renderProfileView() {
  if (isProfileLoading) {
    const loadingCard = el("section", "card");
    loadingCard.appendChild(
      el("p", "empty-state", "Loading student profile from MySQL...")
    );
    viewContainer.innerHTML = "";
    viewContainer.appendChild(loadingCard);
    return;
  }

  const student =
    activeProfileData ||
    allStudents.find((s) => Number(s.id) === Number(activeProfileId));

  if (!student) {
    const card = el("section", "card");
    card.appendChild(
      el("p", "empty-state", "Student record not found in MySQL.")
    );
    const back = el("button", "btn btn-primary", "Back to All Students");
    back.type = "button";
    back.addEventListener("click", () => navigateTo("students"));
    card.appendChild(back);
    viewContainer.innerHTML = "";
    viewContainer.appendChild(card);
    return;
  }

  const card = el("section", "card");
  const header = el("div", "card-header");
  const box = el("div");
  box.appendChild(el("h2", "card-title", getStudentName(student)));
  box.appendChild(
    el(
      "p",
      "card-desc",
      `${student.register_number || "-"} • ${student.department || "-"}`
    )
  );
  header.appendChild(box);

  const backBtn = el("button", "btn btn-secondary btn-sm", "← Back to Students");
  backBtn.type = "button";
  backBtn.addEventListener("click", () => navigateTo("students"));
  header.appendChild(backBtn);
  card.appendChild(header);

  const tabs = [
    ["personal", "Personal Details"],
    ["attendance", "Attendance"],
    ["leave_od", "Leave & On-Duty"],
    ["marks", "Academic Marks"],
    ["subjects", "Subject Performance"],
    ["activities", "Extracurricular Activities"],
    ["clubs", "NCC / NSS / Clubs"],
    ["sports", "Sports & Achievements"],
    ["placements", "Placements & Internships"],
    ["history", "Four-Year Academic History"],
  ];

  const tabsBar = el("div", "tabs-bar");
  tabs.forEach(([key, label]) => {
    const btn = el(
      "button",
      `tab-btn ${activeProfileTab === key ? "active" : ""}`.trim(),
      label
    );
    btn.type = "button";
    btn.addEventListener("click", () => {
      activeProfileTab = key;
      renderProfileView();
    });
    tabsBar.appendChild(btn);
  });
  card.appendChild(tabsBar);

  if (activeProfileTab === "personal") {
    const grid = el("div", "detail-grid");
    [
      ["Database ID", student.id],
      ["Student Name", getStudentName(student)],
      ["Register Number", student.register_number || "-"],
      ["Department", student.department || "-"],
      ["Academic Year", inferAcademicYear(student.register_number)],
      ["Email", student.email || "-"],
      ["Phone Number", getStudentPhone(student)],
      ["Academic Status", "Active"],
    ].forEach(([label, val]) => {
      const item = el("div", "detail-item");
      item.appendChild(el("div", "detail-label", label));
      item.appendChild(el("div", "detail-value", val));
      grid.appendChild(item);
    });
    card.appendChild(grid);
  } else {
    const currentLabel =
      tabs.find(([k]) => k === activeProfileTab)?.[1] || "Module";
    const infoBox = el("div", "detail-item");
    infoBox.appendChild(el("div", "detail-label", currentLabel));
    infoBox.appendChild(
      el(
        "div",
        "detail-value",
        `No ${currentLabel.toLowerCase()} records are stored in MySQL yet for ${getStudentName(
          student
        )}.`
      )
    );
    card.appendChild(infoBox);
  }

  viewContainer.innerHTML = "";
  viewContainer.appendChild(card);
}

function downloadStudentsCsv() {
  const headers = ["ID", "Name", "Register Number", "Department", "Email", "Phone"];
  const rows = allStudents.map((s) =>
    [
      s.id,
      getStudentName(s),
      s.register_number || "",
      s.department || "",
      s.email || "",
      getStudentPhone(s),
    ]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(",")
  );
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "students_export.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function renderModuleView(section) {
  const card = el("section", "card");
  const meta = SECTION_META[section];
  const header = el("div", "card-header");
  const box = el("div");
  box.appendChild(el("h2", "card-title", meta.title));
  box.appendChild(el("p", "card-desc", meta.subtitle));
  header.appendChild(box);
  card.appendChild(header);

  if (section === "reports") {
    const grid = el("div", "detail-grid");
    const i1 = el("div", "detail-item");
    i1.appendChild(el("div", "detail-label", "Total Student Records"));
    i1.appendChild(el("div", "detail-value", allStudents.length));
    grid.appendChild(i1);

    const i2 = el("div", "detail-item");
    i2.appendChild(el("div", "detail-label", "Departments Represented"));
    i2.appendChild(
      el(
        "div",
        "detail-value",
        departmentsData.filter((d) => d.student_count > 0).length
      )
    );
    grid.appendChild(i2);
    card.appendChild(grid);

    const actions = el("div", "form-actions");
    const exportBtn = el("button", "btn btn-primary", "Download Students CSV");
    exportBtn.type = "button";
    exportBtn.disabled = allStudents.length === 0;
    exportBtn.addEventListener("click", downloadStudentsCsv);
    actions.appendChild(exportBtn);
    card.appendChild(actions);
  } else if (section === "settings") {
    const grid = el("div", "detail-grid");
    [
      ["Frontend & Proxy", "Node.js / Express (http://localhost:3000)"],
      ["Backend API", "Python Flask (http://127.0.0.1:5001)"],
      ["Database Name", "student_db (XAMPP MySQL)"],
      [
        "Existing Tables",
        (dashboardStats?.available_tables || ["students"]).join(", "),
      ],
      [
        "Connection Status",
        healthState.database === "connected"
          ? "Connected"
          : healthState.database || "Unknown",
      ],
    ].forEach(([label, val]) => {
      const item = el("div", "detail-item");
      item.appendChild(el("div", "detail-label", label));
      item.appendChild(el("div", "detail-value", val));
      grid.appendChild(item);
    });
    card.appendChild(grid);
  } else {
    const grid = el("div", "detail-grid");
    const studentsItem = el("div", "detail-item");
    studentsItem.appendChild(el("div", "detail-label", "Registered Students"));
    studentsItem.appendChild(
      el("div", "detail-value", `${allStudents.length} students in MySQL`)
    );
    grid.appendChild(studentsItem);

    const statusItem = el("div", "detail-item");
    statusItem.appendChild(el("div", "detail-label", "Database Integration"));
    statusItem.appendChild(
      el(
        "div",
        "detail-value",
        `This ${meta.title} section is ready for a dedicated MySQL table. No fake records are shown.`
      )
    );
    grid.appendChild(statusItem);
    card.appendChild(grid);
  }

  viewContainer.innerHTML = "";
  viewContainer.appendChild(card);
}

function renderCurrentView() {
  const section = getCurrentSectionFromHash();
  updateActiveNav(section);

  if (section === "dashboard") {
    renderDashboardView();
  } else if (section === "students") {
    renderStudentsView();
  } else if (section === "departments") {
    renderDepartmentsView();
  } else if (section === "profile") {
    renderProfileView();
  } else {
    renderModuleView(section);
  }
}

async function loadStudentsByDepartment(deptName) {
  isDepartmentLoading = true;
  renderCurrentView();
  try {
    const res = await fetch(
      `/api/students?department=${encodeURIComponent(deptName)}`
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      departmentStudents = [];
      showStatus(data.message || "Could not filter students by department.", "error");
    } else {
      departmentStudents = Array.isArray(data.students) ? data.students : [];
    }
  } catch {
    departmentStudents = [];
    showStatus("Failed to load department students from backend.", "error");
  } finally {
    isDepartmentLoading = false;
    renderCurrentView();
  }
}

async function loadStudentProfile(studentId) {
  isProfileLoading = true;
  renderCurrentView();
  try {
    const res = await fetch(`/api/students/${encodeURIComponent(studentId)}`);
    const data = await res.json();
    if (res.ok && data.success) {
      activeProfileData = data.student;
    } else {
      activeProfileData = null;
      showStatus(data.message || "Could not load student profile.", "error");
    }
  } catch {
    activeProfileData = null;
    showStatus("Failed to load student profile from backend.", "error");
  } finally {
    isProfileLoading = false;
    renderCurrentView();
  }
}

async function checkHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    healthState = data;
    if (res.ok && data.database === "connected") {
      dbStatusBadge.textContent = "MySQL: Connected";
      dbStatusBadge.className = "db-pill connected";
    } else {
      dbStatusBadge.textContent = "MySQL: Disconnected";
      dbStatusBadge.className = "db-pill error";
    }
  } catch {
    healthState = { status: "error", database: "disconnected" };
    dbStatusBadge.textContent = "Backend: Offline";
    dbStatusBadge.className = "db-pill error";
  }
}

async function fetchAllDashboardData() {
  hideStatus();
  refreshBtn.disabled = true;
  refreshBtn.textContent = "Loading...";

  try {
    const [statsRes, deptsRes, studentsRes] = await Promise.all([
      fetch("/api/dashboard/stats"),
      fetch("/api/departments"),
      fetch("/api/students"),
    ]);

    const [statsJson, deptsJson, studentsJson] = await Promise.all([
      statsRes.json(),
      deptsRes.json(),
      studentsRes.json(),
    ]);

    if (!studentsRes.ok || !studentsJson.success) {
      allStudents = [];
      showStatus(
        studentsJson.message || "Failed to fetch student records from backend.",
        "error"
      );
    } else {
      allStudents = Array.isArray(studentsJson.students)
        ? studentsJson.students
        : [];
    }

    dashboardStats = statsRes.ok && statsJson.success ? statsJson : null;
    departmentsData =
      deptsRes.ok && deptsJson.success && Array.isArray(deptsJson.departments)
        ? deptsJson.departments
        : [];

    if (selectedDepartment) {
      await loadStudentsByDepartment(selectedDepartment);
    } else {
      renderCurrentView();
    }
  } catch (error) {
    console.error("Dashboard fetch error:", error);
    allStudents = [];
    showStatus(
      "Cannot connect to backend. Make sure both Python Flask (app.py) and Node.js (server.js) are running.",
      "error"
    );
    renderCurrentView();
  } finally {
    refreshBtn.disabled = false;
    refreshBtn.textContent = "Refresh Data";
  }
}

document.querySelectorAll(".sidebar-link[data-section]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const section = btn.dataset.section;
    if (section === "departments") {
      selectedDepartment = "";
      departmentStudents = [];
    }
    navigateTo(section);
    closeMobileSidebar();
  });
});

window.addEventListener("hashchange", renderCurrentView);
refreshBtn.addEventListener("click", () => {
  checkHealth();
  fetchAllDashboardData();
});

checkHealth();
fetchAllDashboardData();
