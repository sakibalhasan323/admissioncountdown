import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.1/firebase-app.js";
import {
  collection,
  doc,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.13.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const firebaseApp = initializeApp(firebaseConfig);
const firebaseDb = getFirestore(firebaseApp);

(() => {
  const STORAGE_KEY = "bd_arts_exam_countdown_v3";
  const SELECTED_KEY = "bd_arts_selected_exam_v3";
  const THEME_KEY = "bd_arts_exam_theme_v3";

  const DEFAULT_EXAMS = [
    {
      id: "ju-c-unit",
      code: "JU",
      university: "Jahangirnagar University (JU)",
      unit: "C & C1 Units — Arts, Humanities, Drama & Fine Arts",
      dateISO: "2027-01-10T09:00:00+06:00",
      venue: "JU Campus, Savar",
      note: "Tentative exam window: Jan 10–21, 2027 (excludes Fridays & Saturdays)"
    },
    {
      id: "jnu-b-unit",
      code: "JnU",
      university: "Jagannath University (JnU)",
      unit: "B Unit — Arts & Law",
      dateISO: "2027-01-15T10:00:00+06:00",
      venue: "Dhaka Centers",
      note: "Friday, 15 January 2027 • 10:00 AM – 11:00 AM"
    },
    {
      id: "cu-b1-unit",
      code: "CU B1",
      university: "University of Chittagong (CU)",
      unit: "B1 Sub-unit — Drama, Music & Fine Arts",
      dateISO: "2027-02-03T10:30:00+06:00",
      venue: "CU Campus Only",
      note: "Wednesday, 03 February 2027 • 10:30 AM"
    },
    {
      id: "cu-b2-unit",
      code: "CU B2",
      university: "University of Chittagong (CU)",
      unit: "B2 Sub-unit — Arabic, Islamic Studies & Pali",
      dateISO: "2027-02-04T10:30:00+06:00",
      venue: "CU Campus Only",
      note: "Thursday, 04 February 2027 • 10:30 AM"
    },
    {
      id: "cu-b-unit",
      code: "CU B",
      university: "University of Chittagong (CU)",
      unit: "B Unit — Arts & Humanities",
      dateISO: "2027-02-05T10:30:00+06:00",
      venue: "CU, DU & RU Campuses",
      note: "Friday, 05 February 2027 • 10:30 AM"
    }
  ];

  let exams = loadExams();
  let selectedExamId = loadSelectedExamId();
  let statusTimeout = null;

  function cloneValue(value) {
    if (typeof structuredClone === "function") return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  // DOM Elements
  const heroCard = document.getElementById("heroCard");
  const horizontalTrack = document.getElementById("horizontalTrack");
  const dhakaClock = document.getElementById("dhakaClock");
  const statusBanner = document.getElementById("statusBanner");

  const customizeBackdrop = document.getElementById("customizeBackdrop");
  const customizeDrawer = document.getElementById("customizeDrawer");
  const toggleCustomizeBtn = document.getElementById("toggleCustomizeBtn");
  const closeCustomizeBtn = document.getElementById("closeCustomizeBtn");
  const examForm = document.getElementById("examForm");
  const formHeading = document.getElementById("formHeading");
  const examIdInput = document.getElementById("examId");
  const universityInput = document.getElementById("universityInput");
  const unitInput = document.getElementById("unitInput");
  const dateInput = document.getElementById("dateInput");
  const approximateDateToggle = document.getElementById("approximateDateToggle");
  const approximateDateRange = document.getElementById("approximateDateRange");
  const approximateStartInput = document.getElementById("approximateStartInput");
  const approximateEndInput = document.getElementById("approximateEndInput");
  const venueInput = document.getElementById("venueInput");
  const noteInput = document.getElementById("noteInput");
  const formError = document.getElementById("formError");
  const saveExamLabel = document.getElementById("saveExamLabel");
  const cancelEditBtn = document.getElementById("cancelEditBtn");
  const resetDefaultsBtn = document.getElementById("resetDefaultsBtn");

  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themeToggleLabel = document.getElementById("themeToggleLabel");
  const themeIconSun = document.getElementById("themeIconSun");
  const themeIconMoon = document.getElementById("themeIconMoon");
  const leftAdSlot = document.getElementById("leftAdSlot");
  const rightAdSlot = document.getElementById("rightAdSlot");
  const mobileBetweenAdSlot = document.getElementById("mobileBetweenAdSlot");
  const mobileAdSlot = document.getElementById("mobileAdSlot");

  function loadExams() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      // Fallback
    }
    return cloneValue(DEFAULT_EXAMS);
  }

  function loadSelectedExamId() {
    try {
      const savedId = localStorage.getItem(SELECTED_KEY);
      if (savedId && exams.some((ex) => ex.id === savedId)) {
        return savedId;
      }
    } catch (e) {
      // Fallback
    }
    const sorted = [...exams].sort((a, b) => new Date(a.dateISO) - new Date(b.dateISO));
    return sorted[0] ? sorted[0].id : null;
  }

  function saveExams() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(exams));
    } catch (e) {
      showStatus("Changes applied for this session (browser storage unavailable).");
    }
  }

  function setSelectedExam(id) {
    selectedExamId = id;
    try {
      localStorage.setItem(SELECTED_KEY, id);
    } catch (e) {
      // Ignore storage errors
    }
    renderAll();
  }

  function showStatus(message, undoAction = null) {
    const messageSpan = document.createElement("span");
    messageSpan.className = "status-message";
    messageSpan.textContent = message;
    statusBanner.replaceChildren(messageSpan);

    if (undoAction) {
      const undoButton = document.createElement("button");
      undoButton.type = "button";
      undoButton.className = "status-undo-btn";
      undoButton.textContent = "Undo";
      undoButton.addEventListener("click", () => {
        undoAction();
        statusBanner.classList.add("hidden");
      });
      statusBanner.appendChild(undoButton);
    }

    statusBanner.classList.remove("hidden");
    if (statusTimeout) clearTimeout(statusTimeout);
    statusTimeout = setTimeout(() => {
      statusBanner.classList.add("hidden");
    }, 5000);
  }

  function safeHttpsUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function renderAdSlot(slot, ad) {
    slot.replaceChildren();
    slot.classList.remove("has-ad");
    if (!ad || !ad.active) return;

    if (typeof ad.code === "string" && ad.code.trim()) {
      const frame = document.createElement("iframe");
      frame.title = ad.name || "Advertisement";
      frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}body>*{max-width:100%;max-height:100%}</style></head><body>${ad.code.trim()}</body></html>`;
      frame.sandbox = "allow-scripts allow-popups allow-popups-to-escape-sandbox allow-same-origin";
      frame.loading = "lazy";
      frame.referrerPolicy = "no-referrer";
      frame.style.width = "100%";
      frame.style.height = "100%";
      frame.style.border = "0";
      slot.appendChild(frame);
      slot.classList.add("has-ad");
      return;
    }

    const imageUrl = safeHttpsUrl(ad.imageUrl);
    const targetUrl = safeHttpsUrl(ad.targetUrl);
    if (!imageUrl) return;

    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = ad.name || "Advertisement";
    image.loading = "lazy";

    if (!targetUrl) {
      slot.appendChild(image);
      slot.classList.add("has-ad");
      return;
    }

    const link = document.createElement("a");
    link.className = "ad-slot-link";
    link.href = targetUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", ad.name || "Advertisement");

    link.appendChild(image);
    slot.appendChild(link);
    slot.classList.add("has-ad");
  }

  function getVisitorSessionId() {
    const storageKey = "bd_arts_visitor_session_v1";
    try {
      const storedId = sessionStorage.getItem(storageKey);
      if (storedId) return storedId;
      const id = crypto.randomUUID
        ? crypto.randomUUID()
        : `visitor-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      sessionStorage.setItem(storageKey, id);
      return id;
    } catch {
      return `visitor-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }
  }

  async function trackVisitor() {
    try {
      if (sessionStorage.getItem("bd_arts_visitor_tracked_v1")) return;
    } catch {
      // Continue with a one-time request for this page load.
    }

    const sessionId = getVisitorSessionId();
    const visitorInfo = await getVisitorInfo();
    try {
      await setDoc(doc(firebaseDb, "visitorSessions", sessionId), {
        sessionId,
        createdAt: serverTimestamp(),
        ...visitorInfo
      });
      try {
        sessionStorage.setItem("bd_arts_visitor_tracked_v1", "1");
      } catch {
        // Tracking still succeeded for this page load.
      }
    } catch (error) {
      console.error("Visitor tracking failed:", error);
    }
  }

  async function getVisitorInfo() {
    const ua = navigator.userAgent || "";
    const uaData = navigator.userAgentData;
    let highEntropyData = {};

    if (uaData?.getHighEntropyValues) {
      try {
        highEntropyData = await uaData.getHighEntropyValues([
          "architecture",
          "bitness",
          "fullVersionList",
          "mobile",
          "model",
          "platform",
          "platformVersion"
        ]);
      } catch {
        // High-entropy fields can be denied by privacy settings; continue with reliable fallback data.
      }
    }

    let browserName = "Unknown";
    let browserVersion = "";

    if (uaData?.brands?.length) {
      const ignoredBrands = ["Not_A Brand", "Not;A=Brand", "Chromium"];
      const brand = uaData.brands.find((item) => !ignoredBrands.includes(item.brand));
      if (brand) {
        browserName = brand.brand;
        browserVersion = brand.version;
        const exactBrand = highEntropyData.fullVersionList?.find(
          (item) => item.brand === brand.brand
        );
        if (exactBrand?.version) browserVersion = exactBrand.version;
      }
    }

    if (browserName === "Unknown") {
      const browserPatterns = [
        [/Edg(?:e|A|iOS)?\/([\d.]+)/, "Edge"],
        [/OPR\/([\d.]+)/, "Opera"],
        [/SamsungBrowser\/([\d.]+)/, "Samsung Internet"],
        [/Firefox\/([\d.]+)/, "Firefox"],
        [/CriOS\/([\d.]+)/, "Chrome"],
        [/Chrome\/([\d.]+)/, "Chrome"],
        [/Version\/([\d.]+).*Safari/, "Safari"],
        [/MSIE ([\d.]+)/, "Internet Explorer"],
        [/Trident\/.*rv:([\d.]+)/, "Internet Explorer"]
      ];

      for (const [pattern, name] of browserPatterns) {
        const match = ua.match(pattern);
        if (match) {
          browserName = name;
          browserVersion = match[1];
          break;
        }
      }
    }

    const uaPlatform = highEntropyData.platform || uaData?.platform || "";
    let operatingSystem = "Unknown";
    if (/Windows/i.test(uaPlatform) || /Windows NT/i.test(ua)) operatingSystem = "Windows";
    else if (/Android/i.test(uaPlatform) || /Android/i.test(ua)) operatingSystem = "Android";
    else if (/iOS/i.test(uaPlatform) || /iPhone|iPad|iPod/i.test(ua)) operatingSystem = "iOS";
    else if (/macOS/i.test(uaPlatform) || /Mac OS X/i.test(ua)) operatingSystem = "macOS";
    else if (/Chrome OS/i.test(uaPlatform) || /CrOS/i.test(ua)) operatingSystem = "ChromeOS";
    else if (/Linux/i.test(uaPlatform) || /Linux/i.test(ua)) operatingSystem = "Linux";

    const mobileHint = highEntropyData.mobile ?? uaData?.mobile;
    let deviceType = "Desktop";
    if (/iPad|Tablet|PlayBook/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua))) {
      deviceType = "Tablet";
    } else if (mobileHint === true || /Mobi|iPhone|iPod/i.test(ua)) {
      deviceType = "Mobile";
    } else if (/Android/i.test(ua) && !/Mobile/i.test(ua)) {
      deviceType = "Tablet";
    } else if (/Android/i.test(ua)) {
      deviceType = "Mobile";
    }

    const androidModelMatch = ua.match(/;\s*([^;]+?)\s+Build\//i);
    const rawAndroidModel = androidModelMatch?.[1] || "";
    const genericModels = new Set(["", "K", "UNKNOWN", "N/A"]);
    const highEntropyModel = highEntropyData.model?.trim() || "";
    const rawDeviceModel = genericModels.has(highEntropyModel.toUpperCase())
      ? rawAndroidModel
      : highEntropyModel || rawAndroidModel;
    const knownDeviceModels = new Map([
      ["SM-M307F", "Samsung Galaxy M30s"]
    ]);
    const modelCode = rawDeviceModel
      .replace(/^SAMSUNG[-_ ]+/i, "")
      .replace(/^OPPO[-_ ]+/i, "")
      .replace(/^XIAOMI[-_ ]+/i, "")
      .trim();
    const detectedModel = genericModels.has(modelCode.toUpperCase())
      ? ""
      : knownDeviceModels.get(modelCode.toUpperCase()) || modelCode;
    let deviceManufacturer = "Unknown";

    if (/SAMSUNG/i.test(rawDeviceModel) || /SAMSUNG/i.test(rawAndroidModel) || /^SM-/i.test(modelCode)) {
      deviceManufacturer = "Samsung";
    } else if (/OPPO/i.test(rawDeviceModel) || /OPPO/i.test(rawAndroidModel) || /^CPH/i.test(modelCode)) {
      deviceManufacturer = "OPPO";
    } else if (/XIAOMI/i.test(rawDeviceModel) || /XIAOMI/i.test(rawAndroidModel) || /^M\d{4}/i.test(modelCode)) {
      deviceManufacturer = "Xiaomi";
    }

    let deviceName = "Unknown";
    if (operatingSystem === "Android") {
      if (detectedModel) {
        const reliableManufacturer = deviceManufacturer === "Unknown"
          ? ""
          : deviceManufacturer;
        const modelAlreadyNamed = reliableManufacturer &&
          detectedModel.toLowerCase().startsWith(deviceManufacturer.toLowerCase());
        deviceName = modelAlreadyNamed
          ? detectedModel
          : `${reliableManufacturer ? `${reliableManufacturer} ` : ""}${detectedModel}`;
      }
    } else if (operatingSystem === "Windows" || operatingSystem === "macOS" ||
      operatingSystem === "ChromeOS" || operatingSystem === "Linux") {
      deviceName = uaPlatform || operatingSystem;
    }

    return {
      deviceName,
      deviceManufacturer,
      deviceModel: detectedModel,
      deviceType,
      browserName,
      browserVersion,
      operatingSystem,
      screenWidth: Number(screen.width) || 0,
      screenHeight: Number(screen.height) || 0,
      viewportWidth: Number(window.innerWidth) || 0,
      viewportHeight: Number(window.innerHeight) || 0,
      platform: uaPlatform || navigator.platform || "",
      platformVersion: highEntropyData.platformVersion || "",
      architecture: highEntropyData.architecture || "",
      bitness: highEntropyData.bitness || "",
      language: navigator.language || "",
      userAgent: ua
    };
  }

  function initFirebasePublic() {
    onSnapshot(collection(firebaseDb, "exams"), (snapshot) => {
      if (snapshot.empty) return;
      exams = snapshot.docs.map((examDoc) => ({
        id: examDoc.id,
        ...examDoc.data()
      }));
      renderAll();
    }, (error) => {
      console.error("Live exam data failed:", error);
    });

    onSnapshot(collection(firebaseDb, "ads"), (snapshot) => {
      const ads = {};
      snapshot.docs.forEach((adDoc) => {
        ads[adDoc.id] = adDoc.data();
      });
      renderAdSlot(leftAdSlot, ads.left);
      renderAdSlot(rightAdSlot, ads.right);
      renderAdSlot(mobileBetweenAdSlot, ads["mobile-between"]);
      renderAdSlot(mobileAdSlot, ads.mobile);
    }, (error) => {
      console.error("Live ad data failed:", error);
    });

    trackVisitor();
  }

  // Theme
  function initTheme() {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
      updateThemeUI(true);
    }
  }

  function updateThemeUI(isDark) {
    themeToggleLabel.textContent = isDark ? "Light" : "Dark";
    themeIconSun.classList.toggle("hidden", !isDark);
    themeIconMoon.classList.toggle("hidden", isDark);
  }

  themeToggleBtn.addEventListener("click", () => {
    const isCurrentlyDark = document.documentElement.getAttribute("data-theme") === "dark";
    const nextDark = !isCurrentlyDark;
    if (nextDark) {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem(THEME_KEY, "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem(THEME_KEY, "light");
    }
    updateThemeUI(nextDark);
  });

  // Customize Modal Controls
  function openDrawer(focusField = true) {
    customizeBackdrop.classList.remove("hidden");
    customizeDrawer.classList.remove("hidden");
    toggleCustomizeBtn.setAttribute("aria-expanded", "true");
    document.body.classList.add("modal-open");
    if (focusField) universityInput.focus();
  }

  function closeDrawer() {
    customizeBackdrop.classList.add("hidden");
    customizeDrawer.classList.add("hidden");
    toggleCustomizeBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("modal-open");
    resetForm();
  }

  toggleCustomizeBtn.addEventListener("click", () => openDrawer());
  closeCustomizeBtn.addEventListener("click", closeDrawer);
  customizeBackdrop.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !customizeDrawer.classList.contains("hidden")) {
      closeDrawer();
    }
  });

  function resetForm() {
    examIdInput.value = "";
    examForm.reset();
    formError.classList.add("hidden");
    formError.textContent = "";
    formHeading.textContent = "Add or Edit Exam";
    saveExamLabel.textContent = "Add Exam";
    cancelEditBtn.classList.add("hidden");
    setApproximateDateMode(false);
  }

  function setApproximateDateMode(isApproximate) {
    approximateDateToggle.checked = isApproximate;
    approximateDateRange.classList.toggle("hidden", !isApproximate);
    dateInput.required = !isApproximate;
    dateInput.disabled = isApproximate;
    approximateStartInput.required = isApproximate;
    approximateEndInput.required = isApproximate;
  }

  approximateDateToggle.addEventListener("change", () => {
    setApproximateDateMode(approximateDateToggle.checked);
  });

  cancelEditBtn.addEventListener("click", resetForm);

  resetDefaultsBtn.addEventListener("click", () => {
    exams = cloneValue(DEFAULT_EXAMS);
    saveExams();
    setSelectedExam(exams[0].id);
    closeDrawer();
    showStatus("Restored official 2026–2027 CU, JU, and JnU Arts exam dates.");
  });

  function buildShortTag(uniName, unitName) {
    const upperUni = uniName.toUpperCase();
    const unitMatch = unitName.match(/^([A-Za-z0-9]+)/);
    const unitCode = unitMatch ? unitMatch[1].toUpperCase() : "";

    if (upperUni.includes("JAHANGIRNAGAR") || upperUni.includes("(JU)") || upperUni.startsWith("JU")) {
      return unitCode ? `JU ${unitCode}` : "JU";
    }
    if (upperUni.includes("JAGANNATH") || upperUni.includes("(JNU)") || upperUni.startsWith("JNU")) {
      return unitCode ? `JnU ${unitCode}` : "JnU";
    }
    if (upperUni.includes("CHITTAGONG") || upperUni.includes("(CU)") || upperUni.startsWith("CU")) {
      return unitCode ? `CU ${unitCode}` : "CU";
    }
    const acronymMatch = uniName.match(/\(([A-Za-z]{2,5})\)/);
    if (acronymMatch) {
      return unitCode ? `${acronymMatch[1]} ${unitCode}` : acronymMatch[1];
    }
    const shortName = uniName.split(" ")[0].slice(0, 8);
    return unitCode ? `${shortName} ${unitCode}` : shortName;
  }

  function toDhakaInputString(isoString) {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "";
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }).formatToParts(d)
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, part.value])
    );
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
  }

  function formatDhakaReadable(isoString) {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "Date not set";
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      weekday: "short",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    }).format(d);
  }

  function formatApproximateRange(startDate, endDate) {
    const formatDate = (dateString) => {
      const date = new Date(`${dateString}T00:00:00+06:00`);
      if (Number.isNaN(date.getTime())) return "Date not set";
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Dhaka",
        day: "2-digit",
        month: "short",
        year: "numeric"
      }).format(date);
    };
    return `${formatDate(startDate)} – ${formatDate(endDate)}`;
  }

  examForm.addEventListener("submit", (event) => {
    event.preventDefault();
    formError.classList.add("hidden");

    const university = universityInput.value.trim();
    const unit = unitInput.value.trim();
    const rawDate = dateInput.value;
    const isApproximate = approximateDateToggle.checked;
    const approximateStartDate = approximateStartInput.value;
    const approximateEndDate = approximateEndInput.value;
    const venue = venueInput.value.trim() || "Campus Center";
    const note = noteInput.value.trim();

    if (!university || !unit || (!isApproximate && !rawDate) || (isApproximate && (!approximateStartDate || !approximateEndDate))) {
      formError.textContent = "Please enter the university name, unit, and date.";
      formError.classList.remove("hidden");
      return;
    }

    const dateISO = isApproximate
      ? `${approximateStartDate}T09:00:00+06:00`
      : `${rawDate}:00+06:00`;
    if (Number.isNaN(new Date(dateISO).getTime())) {
      formError.textContent = "Please choose a valid exam date and time.";
      formError.classList.remove("hidden");
      return;
    }

    if (isApproximate && approximateEndDate < approximateStartDate) {
      formError.textContent = "The approximate end date must be on or after the start date.";
      formError.classList.remove("hidden");
      return;
    }

    const existingId = examIdInput.value;
    const code = buildShortTag(university, unit);

    if (existingId) {
      const idx = exams.findIndex((item) => item.id === existingId);
      if (idx !== -1) {
        const previousExams = cloneValue(exams);
        const previousSelectedId = selectedExamId;
        exams[idx] = {
          ...exams[idx],
          code,
          university,
          unit,
          dateISO,
          approximate: isApproximate,
          approximateStartDate: isApproximate ? approximateStartDate : "",
          approximateEndDate: isApproximate ? approximateEndDate : "",
          venue,
          note: note || (isApproximate
            ? formatApproximateRange(approximateStartDate, approximateEndDate)
            : formatDhakaReadable(dateISO))
        };
        saveExams();
        setSelectedExam(existingId);
        showStatus(`Updated ${university} (${unit}).`, () => {
          exams = previousExams;
          saveExams();
          setSelectedExam(previousSelectedId);
        });
      }
    } else {
      const newId = "custom-" + Date.now();
      exams.push({
        id: newId,
        code,
        university,
        unit,
        dateISO,
        approximate: isApproximate,
        approximateStartDate: isApproximate ? approximateStartDate : "",
        approximateEndDate: isApproximate ? approximateEndDate : "",
        venue,
        note: note || (isApproximate
          ? formatApproximateRange(approximateStartDate, approximateEndDate)
          : formatDhakaReadable(dateISO))
      });
      saveExams();
      setSelectedExam(newId);
      showStatus(`Added ${university} (${unit}).`);
    }

    closeDrawer();
  });

  function getTimeParts(targetISO, nowMs) {
    const targetMs = new Date(targetISO).getTime();
    const diff = targetMs - nowMs;
    if (diff <= 0) {
      return { completed: true, days: 0, hours: 0, minutes: 0, seconds: 0, diff };
    }
    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return { completed: false, days, hours, minutes, seconds, diff };
  }

  function formatCompactCountdown(t) {
    if (t.completed) return "Completed";
    const pad = (n) => String(n).padStart(2, "0");
    return `${t.days}d ${pad(t.hours)}h ${pad(t.minutes)}m`;
  }

  function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function openEditForExam(id) {
    const target = exams.find((item) => item.id === id);
    if (!target) return;

    examIdInput.value = target.id;
    universityInput.value = target.university;
    unitInput.value = target.unit;
    dateInput.value = toDhakaInputString(target.dateISO);
    if (target.approximate) {
      setApproximateDateMode(true);
      approximateStartInput.value = target.approximateStartDate || "";
      approximateEndInput.value = target.approximateEndDate || "";
    } else {
      setApproximateDateMode(false);
    }
    venueInput.value = target.venue;
    noteInput.value = target.note || "";

    formHeading.textContent = "Edit Selected Exam";
    saveExamLabel.textContent = "Save Changes";
    cancelEditBtn.classList.remove("hidden");
    openDrawer();
  }

  function deleteExamById(id) {
    const target = exams.find((item) => item.id === id);
    if (!target) return;
    const previousExams = cloneValue(exams);
    const previousSelectedId = selectedExamId;
    exams = exams.filter((item) => item.id !== id);
    saveExams();

    if (selectedExamId === id) {
      const sorted = [...exams].sort((a, b) => new Date(a.dateISO) - new Date(b.dateISO));
      selectedExamId = sorted[0] ? sorted[0].id : null;
      if (selectedExamId) {
        localStorage.setItem(SELECTED_KEY, selectedExamId);
      }
    }

    renderAll();
    showStatus(`Removed ${target.university} (${target.unit}).`, () => {
      exams = previousExams;
      saveExams();
      setSelectedExam(previousSelectedId);
    });
  }

  function renderHero() {
    const nowMs = Date.now();
    let activeExam = exams.find((ex) => ex.id === selectedExamId);
    if (!activeExam && exams.length > 0) {
      activeExam = exams[0];
      selectedExamId = activeExam.id;
    }

    if (!activeExam) {
      heroCard.innerHTML = `
        <div class="hero-identity">
          <h2 class="hero-uni-title">No exams in your tracker</h2>
          <p class="hero-unit-subtitle">Click Customize above to add an exam date or restore defaults.</p>
        </div>
      `;
      return;
    }

    const t = getTimeParts(activeExam.dateISO, nowMs);
    const pad = (n) => String(n).padStart(2, "0");

    let statusClass = "status-upcoming";
    let statusText = "Upcoming";
    if (t.completed) {
      statusClass = "status-completed";
      statusText = "Completed";
    } else if (t.days <= 14) {
      statusClass = "status-soon";
      statusText = "Under 2 Weeks";
    }

    heroCard.innerHTML = `
      <div class="hero-top-row">
        <div class="hero-badges">
          <span class="uni-tag">${escapeHTML(activeExam.code)}</span>
          <span class="status-badge ${statusClass}">
            <span class="status-dot" aria-hidden="true"></span>
            ${statusText}
          </span>
        </div>

        <div class="hero-actions">
          <button type="button" class="btn-icon-sm" id="heroEditBtn" aria-label="Edit focused exam">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
            </svg>
            <span>Edit</span>
          </button>
          <button type="button" class="btn-icon-sm delete-btn" id="heroDeleteBtn" aria-label="Remove focused exam">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
            <span>Remove</span>
          </button>
        </div>
      </div>

      <div class="hero-identity">
        <h2 class="hero-uni-title">${escapeHTML(activeExam.university)}</h2>
        <p class="hero-unit-subtitle">${escapeHTML(activeExam.unit)}</p>
      </div>

      <div class="hero-countdown-grid" data-hero-iso="${escapeHTML(activeExam.dateISO)}">
        <div class="hero-time-box">
          <span class="hero-time-value" data-part="days">${t.days}</span>
          <span class="hero-time-label">Days</span>
        </div>
        <div class="hero-time-box">
          <span class="hero-time-value" data-part="hours">${pad(t.hours)}</span>
          <span class="hero-time-label">Hours</span>
        </div>
        <div class="hero-time-box">
          <span class="hero-time-value" data-part="minutes">${pad(t.minutes)}</span>
          <span class="hero-time-label">Minutes</span>
        </div>
        <div class="hero-time-box">
          <span class="hero-time-value" data-part="seconds">${pad(t.seconds)}</span>
          <span class="hero-time-label">Seconds</span>
        </div>
      </div>

      <div class="hero-footer-meta">
        <span><strong>Date:</strong> ${escapeHTML(activeExam.approximate
          ? formatApproximateRange(activeExam.approximateStartDate, activeExam.approximateEndDate)
          : formatDhakaReadable(activeExam.dateISO))}</span>
        <span><strong>Venue:</strong> ${escapeHTML(activeExam.venue)}</span>
        ${activeExam.note ? `<span><strong>Note:</strong> ${escapeHTML(activeExam.note)}</span>` : ""}
      </div>
    `;

    document.getElementById("heroEditBtn").addEventListener("click", () => openEditForExam(activeExam.id));
    document.getElementById("heroDeleteBtn").addEventListener("click", () => deleteExamById(activeExam.id));
  }

  function renderStrip() {
    const nowMs = Date.now();
    // Show only OTHER exams (exclude the currently selected main exam)
    const otherExams = [...exams]
      .filter((ex) => ex.id !== selectedExamId)
      .sort((a, b) => new Date(a.dateISO) - new Date(b.dateISO));

    if (otherExams.length === 0) {
      horizontalTrack.innerHTML = `<div class="strip-empty">No other exams scheduled. Click <strong>Customize</strong> above to add more.</div>`;
      return;
    }

    horizontalTrack.innerHTML = otherExams
      .map((ex) => {
        const t = getTimeParts(ex.dateISO, nowMs);
        const miniText = formatCompactCountdown(t);

        return `
          <div class="strip-item" role="listitem">
            <span class="strip-uni-code">${escapeHTML(ex.code)}</span>
            <button
              type="button"
              class="strip-card"
              data-select-id="${escapeHTML(ex.id)}"
              data-strip-iso="${escapeHTML(ex.dateISO)}"
              aria-label="Focus ${escapeHTML(ex.code)} countdown"
            >
              <span class="strip-countdown-mini" data-mini-timer>${miniText}</span>
            </button>
          </div>
        `;
      })
      .join("");

    horizontalTrack.querySelectorAll(".strip-card").forEach((card) => {
      card.addEventListener("click", () => {
        setSelectedExam(card.dataset.selectId);
      });
    });
  }

  function renderAll() {
    renderHero();
    renderStrip();
  }

  function tick() {
    const now = new Date();
    const nowMs = now.getTime();
    const pad = (n) => String(n).padStart(2, "0");

    dhakaClock.textContent = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Dhaka",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    }).format(now);

    const heroGrid = heroCard.querySelector(".hero-countdown-grid");
    if (heroGrid) {
      const t = getTimeParts(heroGrid.dataset.heroIso, nowMs);
      heroGrid.querySelector('[data-part="days"]').textContent = t.days;
      heroGrid.querySelector('[data-part="hours"]').textContent = pad(t.hours);
      heroGrid.querySelector('[data-part="minutes"]').textContent = pad(t.minutes);
      heroGrid.querySelector('[data-part="seconds"]').textContent = pad(t.seconds);
    }

    horizontalTrack.querySelectorAll(".strip-card").forEach((card) => {
      const t = getTimeParts(card.dataset.stripIso, nowMs);
      const miniEl = card.querySelector("[data-mini-timer]");
      if (miniEl) {
        miniEl.textContent = formatCompactCountdown(t);
      }
    });
  }

  initTheme();
  renderAll();
  initFirebasePublic();
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch((error) => {
        console.error("PWA service worker registration failed:", error);
      });
    });
  }
  tick();
  setInterval(tick, 1000);
})();
