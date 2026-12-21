import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.13.1/firebase-auth.js";
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where
} from "https://www.gstatic.com/firebasejs/10.13.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const loginView = document.getElementById("loginView");
const dashboardView = document.getElementById("dashboardView");
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const adminIdentity = document.getElementById("adminIdentity");
const logoutButton = document.getElementById("logoutButton");
const sidebarCollapseButton = document.getElementById("sidebarCollapseButton");
const adminSidebar = document.querySelector(".admin-sidebar");
const mobileMenuButton = document.getElementById("mobileMenuButton");
const adminPageTitle = document.getElementById("adminPageTitle");

const totalVisitors = document.getElementById("totalVisitors");
const todayVisitors = document.getElementById("todayVisitors");
const analyticsTotalVisitors = document.getElementById("analyticsTotalVisitors");
const analyticsTodayVisitors = document.getElementById("analyticsTodayVisitors");
const analyticsSessionCount = document.getElementById("analyticsSessionCount");
const activeExamCount = document.getElementById("activeExamCount");
const activeAdCount = document.getElementById("activeAdCount");
const desktopVisitors = document.getElementById("desktopVisitors");
const mobileVisitors = document.getElementById("mobileVisitors");
const tabletVisitors = document.getElementById("tabletVisitors");
const refreshVisitorButton = document.getElementById("refreshVisitorButton");
const visitorTableBody = document.getElementById("visitorTableBody");
const recentVisitorTableBody = document.getElementById("recentVisitorTableBody");

const examAdminForm = document.getElementById("examAdminForm");
const examAdminId = document.getElementById("examAdminId");
const examUniversity = document.getElementById("examUniversity");
const examUnit = document.getElementById("examUnit");
const examApproximate = document.getElementById("examApproximate");
const exactDateFields = document.getElementById("exactDateFields");
const approximateDateFields = document.getElementById("approximateDateFields");
const examDate = document.getElementById("examDate");
const examStartDate = document.getElementById("examStartDate");
const examEndDate = document.getElementById("examEndDate");
const examVenue = document.getElementById("examVenue");
const examNote = document.getElementById("examNote");
const examAdminError = document.getElementById("examAdminError");
const clearExamButton = document.getElementById("clearExamButton");
const examAdminList = document.getElementById("examAdminList");

const adAdminForm = document.getElementById("adAdminForm");
const adPosition = document.getElementById("adPosition");
const adCode = document.getElementById("adCode");
const adActive = document.getElementById("adActive");
const adAdminError = document.getElementById("adAdminError");
const adAdminList = document.getElementById("adAdminList");

const pageDescriptions = {
  overview: "Overview",
  home: "Exams",
  ads: "Advertisements",
  visitors: "Visitors"
};

const subpageDefaults = {
  overview: "overview-summary",
  home: "home-exams",
  ads: "ads-code",
  visitors: "visitors-analytics"
};

let currentExams = [];
let currentAds = [];
let dashboardListenersStarted = false;

function setError(element, message) {
  element.textContent = message;
  element.classList.toggle("hidden", !message);
}

function setEmpty(container, message) {
  container.replaceChildren();
  const empty = document.createElement("div");
  empty.className = "empty-message";
  empty.textContent = message;
  container.appendChild(empty);
}

function createRecordItem(title, detail, actions = []) {
  const item = document.createElement("div");
  item.className = "record-item";

  const copy = document.createElement("div");
  const titleElement = document.createElement("strong");
  titleElement.textContent = title;
  const detailElement = document.createElement("span");
  detailElement.textContent = detail;
  copy.append(titleElement, detailElement);

  const actionGroup = document.createElement("div");
  actionGroup.className = "record-actions";
  actions.forEach(({ label, className, handler }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    if (className) button.className = className;
    button.addEventListener("click", handler);
    actionGroup.appendChild(button);
  });

  item.append(copy, actionGroup);
  return item;
}

function switchAdminSubpage(subpageName) {
  const targetSection = document.querySelector(`[data-subpage="${subpageName}"]`);
  if (!targetSection) return;
  const mainPage = targetSection.closest("[data-page]")?.dataset.page;
  if (!mainPage) return;

  document.querySelectorAll("[data-subpage-target]").forEach((button) => {
    const active = button.dataset.subpageTarget === subpageName;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  targetSection.scrollIntoView({ behavior: "smooth", block: "start" });
  window.history.replaceState(null, "", `#${mainPage}/${subpageName}`);
}

function switchAdminPage(pageName, subpageName = subpageDefaults[pageName]) {
  if (!pageDescriptions[pageName]) return;

  document.querySelectorAll("[data-page]").forEach((page) => {
    page.classList.toggle("hidden", page.dataset.page !== pageName);
  });
  document.querySelectorAll("[data-admin-page]").forEach((button) => {
    const active = button.dataset.adminPage === pageName;
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });

  adminPageTitle.textContent = pageDescriptions[pageName];
  adminSidebar.classList.remove("nav-open");
  switchAdminSubpage(subpageName);
}

document.querySelectorAll("[data-admin-page]").forEach((button) => {
  button.addEventListener("click", () => switchAdminPage(button.dataset.adminPage));
});

document.querySelectorAll("[data-go-page]").forEach((button) => {
  button.addEventListener("click", () => switchAdminPage(button.dataset.goPage));
});

document.querySelectorAll("[data-subpage-target]").forEach((button) => {
  button.addEventListener("click", () => switchAdminSubpage(button.dataset.subpageTarget));
});

mobileMenuButton.addEventListener("click", () => {
  adminSidebar.classList.toggle("nav-open");
});

function setSidebarCollapsed(collapsed) {
  document.body.classList.toggle("sidebar-collapsed", collapsed);
  sidebarCollapseButton.setAttribute("aria-expanded", String(!collapsed));
  sidebarCollapseButton.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
  sidebarCollapseButton.textContent = collapsed ? "›" : "‹";
  try {
    localStorage.setItem("bd_admin_sidebar_collapsed", String(collapsed));
  } catch {
    // The sidebar still collapses for this page load.
  }
}

sidebarCollapseButton.addEventListener("click", () => {
  setSidebarCollapsed(!document.body.classList.contains("sidebar-collapsed"));
});

try {
  setSidebarCollapsed(localStorage.getItem("bd_admin_sidebar_collapsed") === "true");
} catch {
  setSidebarCollapsed(false);
}

function buildShortTag(university, unit) {
  const upperUniversity = university.toUpperCase();
  const unitMatch = unit.match(/^([A-Za-z0-9]+)/);
  const unitCode = unitMatch ? unitMatch[1].toUpperCase() : "";
  let prefix = "";

  if (upperUniversity.includes("JAHANGIRNAGAR") || upperUniversity.includes("(JU)")) prefix = "JU";
  else if (upperUniversity.includes("JAGANNATH") || upperUniversity.includes("(JNU)")) prefix = "JnU";
  else if (upperUniversity.includes("CHITTAGONG") || upperUniversity.includes("(CU)")) prefix = "CU";
  else {
    const acronym = university.match(/\(([A-Za-z]{2,5})\)/);
    prefix = acronym ? acronym[1] : university.split(" ")[0].slice(0, 8);
  }

  return unitCode ? `${prefix} ${unitCode}` : prefix;
}

function toDhakaInputString(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

function formatDateTime(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Date not set";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function formatApproximateRange(startDate, endDate) {
  const format = (dateString) => {
    const date = new Date(`${dateString}T00:00:00+06:00`);
    return Number.isNaN(date.getTime())
      ? "Date not set"
      : new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Dhaka",
          day: "2-digit",
          month: "short",
          year: "numeric"
        }).format(date);
  };
  return `${format(startDate)} – ${format(endDate)}`;
}

function setApproximateMode(enabled) {
  examApproximate.checked = enabled;
  exactDateFields.classList.toggle("hidden", enabled);
  approximateDateFields.classList.toggle("hidden", !enabled);
  examDate.required = !enabled;
  examStartDate.required = enabled;
  examEndDate.required = enabled;
}

function clearExamForm() {
  examAdminForm.reset();
  examAdminId.value = "";
  setApproximateMode(false);
  setError(examAdminError, "");
}

function fillExamForm(exam) {
  examAdminId.value = exam.id;
  examUniversity.value = exam.university || "";
  examUnit.value = exam.unit || "";
  examVenue.value = exam.venue || "";
  examNote.value = exam.note || "";

  if (exam.approximate) {
    setApproximateMode(true);
    examStartDate.value = exam.approximateStartDate || "";
    examEndDate.value = exam.approximateEndDate || "";
  } else {
    setApproximateMode(false);
    examDate.value = toDhakaInputString(exam.dateISO);
  }

  examAdminForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderExamList() {
  examAdminList.replaceChildren();
  activeExamCount.textContent = String(currentExams.length);
  if (currentExams.length === 0) {
    setEmpty(examAdminList, "No exams added yet.");
    return;
  }

  currentExams
    .slice()
    .sort((a, b) => new Date(a.dateISO) - new Date(b.dateISO))
    .forEach((exam) => {
      const dateText = exam.approximate
        ? formatApproximateRange(exam.approximateStartDate, exam.approximateEndDate)
        : formatDateTime(exam.dateISO);
      const item = createRecordItem(
        `${exam.university} — ${exam.unit}`,
        dateText,
        [
          { label: "Edit", handler: () => fillExamForm(exam) },
          {
            label: "Delete",
            className: "delete-action",
            handler: async () => {
              if (!window.confirm(`Delete ${exam.university} (${exam.unit})?`)) return;
              try {
                await deleteDoc(doc(db, "exams", exam.id));
              } catch (error) {
                console.error(error);
                window.alert("Could not delete this exam.");
              }
            }
          }
        ]
      );
      examAdminList.appendChild(item);
    });
}

function formatPosition(position) {
  const labels = {
    left: "PC left",
    right: "PC right",
    "mobile-between": "Mobile: between main and others",
    mobile: "Mobile: below others"
  };
  return labels[position] || position;
}

function renderAdList() {
  adAdminList.replaceChildren();
  activeAdCount.textContent = String(currentAds.filter((ad) => ad.active).length);
  if (currentAds.length === 0) {
    setEmpty(adAdminList, "No ad code configured yet.");
    return;
  }

  currentAds
    .slice()
    .sort((a, b) => a.position.localeCompare(b.position))
    .forEach((ad) => {
      const status = ad.active ? "Active" : "Inactive";
      const source = ad.code ? "Trusted ad code" : "Legacy URL ad";
      const item = createRecordItem(
        formatPosition(ad.position),
        `${status} · ${source}`,
        [
          {
            label: "Edit",
            handler: () => {
              adPosition.value = ad.position;
              adCode.value = ad.code || "";
              adActive.checked = Boolean(ad.active);
              adAdminForm.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          },
          {
            label: "Delete",
            className: "delete-action",
            handler: async () => {
              if (!window.confirm(`Delete the ${formatPosition(ad.position)} ad?`)) return;
              try {
                await deleteDoc(doc(db, "ads", ad.position));
              } catch (error) {
                console.error(error);
                window.alert("Could not delete this ad.");
              }
            }
          }
        ]
      );
      adAdminList.appendChild(item);
    });
}

function setTableEmpty(tbody, message) {
  tbody.replaceChildren();
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 9;
  cell.className = "table-empty";
  cell.textContent = message;
  row.appendChild(cell);
  tbody.appendChild(row);
}

function renderVisitorTable(tbody, rows, limit = rows.length) {
  tbody.replaceChildren();
  if (rows.length === 0) {
    setTableEmpty(tbody, "No visitor sessions yet.");
    return;
  }

  rows.slice(0, limit).forEach(({ id, data }) => {
    const row = document.createElement("tr");
    const timestamp = data.createdAt?.toDate
      ? data.createdAt.toDate().toLocaleString()
      : "Timestamp unavailable";
    const values = [
      `Visitor ${id.slice(0, 8)}`,
      data.deviceType || "Unknown",
      data.browserName || "Unknown",
      data.browserVersion || "—",
      data.operatingSystem || "Unknown",
      data.screenWidth && data.screenHeight
        ? `${data.screenWidth} × ${data.screenHeight}`
        : "Unknown",
      data.viewportWidth && data.viewportHeight
        ? `${data.viewportWidth} × ${data.viewportHeight}`
        : "Unknown",
      data.language || "Unknown",
      timestamp
    ];

    values.forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    });
    tbody.appendChild(row);
  });
}

function renderVisitorAnalytics(visitorDocs) {
  const deviceCounts = new Map();
  const dataRows = visitorDocs.map((visitorDoc) => ({
    id: visitorDoc.id,
    data: visitorDoc.data()
  }));

  dataRows.forEach(({ data }) => {
    const device = data.deviceType || "Unknown";
    deviceCounts.set(device, (deviceCounts.get(device) || 0) + 1);
  });

  desktopVisitors.textContent = String(deviceCounts.get("Desktop") || 0);
  mobileVisitors.textContent = String(deviceCounts.get("Mobile") || 0);
  tabletVisitors.textContent = String(deviceCounts.get("Tablet") || 0);
  analyticsSessionCount.textContent = String(dataRows.length);

  renderVisitorTable(visitorTableBody, dataRows);
  renderVisitorTable(recentVisitorTableBody, dataRows, 25);
}

async function refreshVisitorStats() {
  totalVisitors.textContent = "--";
  todayVisitors.textContent = "--";
  analyticsTotalVisitors.textContent = "--";
  analyticsTodayVisitors.textContent = "--";
  analyticsSessionCount.textContent = "--";
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  try {
    const [totalCount, todayCount, visitorSnapshot] = await Promise.all([
      getCountFromServer(collection(db, "visitorSessions")),
      getCountFromServer(query(
        collection(db, "visitorSessions"),
        where("createdAt", ">=", todayStart)
      )),
      getDocs(query(
        collection(db, "visitorSessions"),
        orderBy("createdAt", "desc"),
        limit(500)
      ))
    ]);

    const total = String(totalCount.data().count);
    const today = String(todayCount.data().count);
    totalVisitors.textContent = total;
    todayVisitors.textContent = today;
    analyticsTotalVisitors.textContent = total;
    analyticsTodayVisitors.textContent = today;
    renderVisitorAnalytics(visitorSnapshot.docs);
  } catch (error) {
    console.error(error);
    setTableEmpty(visitorTableBody, "Visitor analytics could not be loaded.");
    setTableEmpty(recentVisitorTableBody, "Visitor analytics could not be loaded.");
  }
}

function startDashboardListeners() {
  if (dashboardListenersStarted) return;
  dashboardListenersStarted = true;

  onSnapshot(collection(db, "exams"), (snapshot) => {
    currentExams = snapshot.docs.map((examDoc) => ({
      id: examDoc.id,
      ...examDoc.data()
    }));
    renderExamList();
  }, (error) => {
    console.error(error);
    setEmpty(examAdminList, "Exams could not be loaded.");
  });

  onSnapshot(collection(db, "ads"), (snapshot) => {
    currentAds = snapshot.docs.map((adDoc) => ({
      position: adDoc.id,
      ...adDoc.data()
    }));
    renderAdList();
  }, (error) => {
    console.error(error);
    setEmpty(adAdminList, "Ads could not be loaded.");
  });

  refreshVisitorStats();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setError(loginError, "");
  const email = document.getElementById("adminEmail").value.trim();
  const password = document.getElementById("adminPassword").value;
  const loginButton = document.getElementById("loginButton");
  loginButton.disabled = true;

  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (error) {
    console.error(error);
    setError(loginError, "Email or password is incorrect.");
  } finally {
    loginButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  await signOut(auth);
});

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    loginView.classList.remove("hidden");
    dashboardView.classList.add("hidden");
    return;
  }

  try {
    const adminDoc = await getDoc(doc(db, "admins", user.uid));
    if (!adminDoc.exists()) {
      await signOut(auth);
      setError(loginError, "This account does not have admin access.");
      return;
    }

    loginView.classList.add("hidden");
    dashboardView.classList.remove("hidden");
    adminIdentity.textContent = user.email || "Signed-in admin";
    startDashboardListeners();
  } catch (error) {
    console.error(error);
    await signOut(auth);
    setError(loginError, "Admin access could not be verified.");
  }
});

examApproximate.addEventListener("change", () => {
  setApproximateMode(examApproximate.checked);
});

clearExamButton.addEventListener("click", clearExamForm);

examAdminForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setError(examAdminError, "");

  const university = examUniversity.value.trim();
  const unit = examUnit.value.trim();
  const approximate = examApproximate.checked;
  const startDate = examStartDate.value;
  const endDate = examEndDate.value;
  const rawDate = examDate.value;

  if (!university || !unit || (!approximate && !rawDate) || (approximate && (!startDate || !endDate))) {
    setError(examAdminError, "Enter the university, unit, and required date fields.");
    return;
  }

  if (approximate && endDate < startDate) {
    setError(examAdminError, "The end date must be on or after the start date.");
    return;
  }

  const dateISO = approximate ? `${startDate}T09:00:00+06:00` : `${rawDate}:00+06:00`;
  if (Number.isNaN(new Date(dateISO).getTime())) {
    setError(examAdminError, "Enter a valid date.");
    return;
  }

  const id = examAdminId.value || `exam-${createRandomId()}`;
  const payload = {
    code: buildShortTag(university, unit),
    university,
    unit,
    dateISO,
    approximate,
    approximateStartDate: approximate ? startDate : "",
    approximateEndDate: approximate ? endDate : "",
    venue: examVenue.value.trim() || "Campus Center",
    note: examNote.value.trim() || (approximate
      ? formatApproximateRange(startDate, endDate)
      : formatDateTime(dateISO)),
    updatedAt: serverTimestamp()
  };

  try {
    await setDoc(doc(db, "exams", id), payload, { merge: true });
    clearExamForm();
  } catch (error) {
    console.error(error);
    setError(examAdminError, "The exam could not be saved.");
  }
});

adAdminForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setError(adAdminError, "");
  const position = adPosition.value;
  const code = adCode.value.trim();

  if (!position || !code) {
    setError(adAdminError, "Paste trusted ad code for this placement.");
    return;
  }

  try {
    await setDoc(doc(db, "ads", position), {
      code,
      active: adActive.checked,
      updatedAt: serverTimestamp()
    }, { merge: true });
    adAdminForm.reset();
    adActive.checked = true;
  } catch (error) {
    console.error(error);
    setError(adAdminError, "The ad could not be saved.");
  }
});

refreshVisitorButton.addEventListener("click", refreshVisitorStats);
setApproximateMode(false);
const initialHash = window.location.hash.slice(1);
const [initialPage, initialSubpage] = initialHash.split("/");
switchAdminPage(initialPage || "overview", initialSubpage);

function createRandomId() {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  if (cryptoApi && typeof cryptoApi.getRandomValues === "function") {
    const bytes = new Uint32Array(4);
    cryptoApi.getRandomValues(bytes);
    return Array.from(bytes, (part) => part.toString(16).padStart(8, "0")).join("");
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
