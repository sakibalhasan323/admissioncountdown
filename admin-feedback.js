import { getApp } from "https://www.gstatic.com/firebasejs/10.13.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.13.1/firebase-auth.js";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.13.1/firebase-firestore.js";

const app = getApp();
const auth = getAuth(app);
const db = getFirestore(app);

const feedbackBadge = document.getElementById("feedbackBadge");
const feedbackList = document.getElementById("feedbackList");
const feedbackDetail = document.getElementById("feedbackDetail");
const feedbackBox = document.getElementById("feedbackBox");
const feedbackCategory = document.getElementById("feedbackCategory");
const mobileMenuButton = document.getElementById("mobileMenuButton");
const statusButtons = [...document.querySelectorAll("[data-status]")];

let feedbackItems = [];
let selectedId = "";
let currentStatus = "new";
let currentCategory = "";
let feedbackListener = null;

function formatDate(value) {
  return value?.toDate ? value.toDate().toLocaleString() : "Unknown";
}

function setDetailError(message) {
  const error = document.createElement("p");
  error.className = "fb-msg";
  error.textContent = message;
  feedbackDetail.appendChild(error);
}

function renderList() {
  feedbackList.replaceChildren();
  const filtered = feedbackItems.filter((item) => {
    const statusMatches = currentStatus === "all" || item.data.status === currentStatus;
    const categoryMatches = !currentCategory || item.data.category === currentCategory;
    return statusMatches && categoryMatches;
  });

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "No feedback found.";
    feedbackList.appendChild(empty);
    return;
  }

  filtered.forEach(({ id, data }) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = `fb-row ${data.status || "new"}${id === selectedId ? " open" : ""}`;
    row.addEventListener("click", () => openFeedback(id));

    const category = document.createElement("span");
    category.textContent = data.category || "Other";
    const message = document.createElement("strong");
    message.textContent = data.message || "No message";
    const meta = document.createElement("small");
    meta.textContent = `${data.browser || "Unknown browser"} · ${formatDate(data.createdAt)}`;
    row.append(category, message, meta);
    feedbackList.appendChild(row);
  });
}

function renderDetailPlaceholder() {
  feedbackDetail.replaceChildren();
  const message = document.createElement("p");
  message.className = "empty-message";
  message.textContent = "Select a feedback item to view details.";
  feedbackDetail.appendChild(message);
}

async function updateFeedbackStatus(id, status) {
  try {
    await updateDoc(doc(db, "feedback", id), {
      status,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error(error);
    setDetailError("The feedback status could not be updated.");
  }
}

async function deleteFeedback(id) {
  if (!window.confirm("Permanently delete this feedback?")) return;
  try {
    await Promise.all([
      deleteDoc(doc(db, "feedback", id)),
      deleteDoc(doc(db, "feedbackShots", id))
    ]);
    selectedId = "";
    feedbackBox.classList.remove("viewing");
    renderDetailPlaceholder();
  } catch (error) {
    console.error(error);
    setDetailError("The feedback could not be deleted.");
  }
}

function addDetailField(list, label, value) {
  const term = document.createElement("dt");
  term.textContent = label;
  const detail = document.createElement("dd");
  detail.textContent = value || "Unknown";
  list.append(term, detail);
}

async function renderScreenshots(id) {
  const container = document.createElement("div");
  container.className = "fb-shots";
  try {
    const shotDoc = await getDoc(doc(db, "feedbackShots", id));
    const images = shotDoc.exists() ? shotDoc.data().images : [];
    if (!images?.length) return container;
    images.forEach((src) => {
      const image = document.createElement("img");
      image.src = src;
      image.alt = "Feedback screenshot";
      image.addEventListener("click", () => image.classList.toggle("zoom"));
      container.appendChild(image);
    });
  } catch (error) {
    console.error(error);
    const errorText = document.createElement("p");
    errorText.className = "fb-msg";
    errorText.textContent = "Screenshots could not be loaded.";
    container.appendChild(errorText);
  }
  return container;
}

async function openFeedback(id) {
  selectedId = id;
  feedbackBox.classList.add("viewing");
  renderList();

  const item = feedbackItems.find((entry) => entry.id === id);
  if (!item) return;
  const data = item.data;
  feedbackDetail.replaceChildren();

  const back = document.createElement("button");
  back.type = "button";
  back.className = "secondary-button fb-back";
  back.textContent = "Back";
  back.addEventListener("click", () => {
    feedbackBox.classList.remove("viewing");
    selectedId = "";
    renderList();
    renderDetailPlaceholder();
  });

  const heading = document.createElement("h2");
  heading.textContent = data.category || "Feedback";
  const message = document.createElement("p");
  message.className = "fb-message";
  message.textContent = data.message || "No message";

  const fields = document.createElement("dl");
  addDetailField(fields, "Name", data.name);
  addDetailField(fields, "Email", data.email);
  addDetailField(fields, "Device", data.deviceType);
  addDetailField(fields, "Browser", data.browser);
  addDetailField(fields, "OS", data.os);
  addDetailField(fields, "Received", formatDate(data.createdAt));

  const actions = document.createElement("div");
  actions.className = "button-row";
  const status = document.createElement("button");
  status.type = "button";
  status.className = "secondary-button";
  status.textContent = data.status === "resolved" ? "Reopen" : "Resolve";
  status.addEventListener("click", async () => {
    await updateFeedbackStatus(id, data.status === "resolved" ? "read" : "resolved");
  });
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "secondary-button fb-delete";
  remove.textContent = "Delete";
  remove.addEventListener("click", () => deleteFeedback(id));
  actions.append(status, remove);

  feedbackDetail.append(back, heading, message, fields, actions);
  if (data.hasScreenshot) {
    const shots = await renderScreenshots(id);
    feedbackDetail.insertBefore(shots, actions);
  }

  if (data.status === "new") {
    await updateFeedbackStatus(id, "read");
  }
}

function renderFeedback() {
  const newCount = feedbackItems.filter(({ data }) => data.status === "new").length;
  feedbackBadge.textContent = newCount ? String(newCount) : "";
  mobileMenuButton?.classList.toggle("has-unread", newCount > 0);
  renderList();
  if (selectedId) openFeedback(selectedId);
  else renderDetailPlaceholder();
}

function startFeedbackListener() {
  if (feedbackListener) return;
  feedbackListener = onSnapshot(
    query(collection(db, "feedback"), orderBy("createdAt", "desc")),
    (snapshot) => {
      feedbackItems = snapshot.docs.map((feedbackDoc) => ({
        id: feedbackDoc.id,
        data: feedbackDoc.data()
      }));
      renderFeedback();
    },
    (error) => {
      console.error(error);
      feedbackList.replaceChildren();
      const message = document.createElement("p");
      message.className = "empty-message";
      message.textContent = "Feedback could not be loaded.";
      feedbackList.appendChild(message);
    }
  );
}

function stopFeedbackListener() {
  feedbackListener?.();
  feedbackListener = null;
  feedbackItems = [];
  selectedId = "";
  feedbackBadge.textContent = "";
  mobileMenuButton?.classList.remove("has-unread");
}

statusButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentStatus = button.dataset.status;
    statusButtons.forEach((item) => item.classList.toggle("active", item === button));
    renderList();
  });
});

feedbackCategory.addEventListener("change", () => {
  currentCategory = feedbackCategory.value;
  renderList();
});

onAuthStateChanged(auth, (user) => {
  if (user) startFeedbackListener();
  else stopFeedbackListener();
});
