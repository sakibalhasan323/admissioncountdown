import { getApp } from "https://www.gstatic.com/firebasejs/10.13.1/firebase-app.js";
import { collection, doc, getFirestore, serverTimestamp, writeBatch } from "https://www.gstatic.com/firebasejs/10.13.1/firebase-firestore.js";

const db = getFirestore(getApp());
const MAX_SHOT = 300000;
const svg = (d) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

document.head.insertAdjacentHTML("beforeend", `<style>
.fb-dock{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));z-index:35;display:grid;gap:8px;justify-items:start}
.fb-btn{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;border:1px solid var(--border);background:var(--surface);color:var(--primary);cursor:pointer;box-shadow:0 4px 14px #0002}
.fb-btn.main{background:var(--primary);border-color:var(--primary);color:#fff}
.fb-toast{position:fixed;left:64px;bottom:16px;max-width:min(280px,calc(100vw - 80px));padding:10px 12px;border-radius:10px;background:#1d2328;color:#fff;font-size:13px;z-index:36}
.fb-dialog{width:min(460px,calc(100% - 20px));max-height:calc(100dvh - 20px);padding:20px;border:1px solid var(--border);border-radius:16px;background:var(--surface);color:var(--text-primary);overflow-y:auto}
.fb-dialog::backdrop{background:#0008}
.fb-dialog h2{margin:0 0 4px;font-size:19px}
.fb-dialog label{display:block;margin-top:12px;font-size:13px;font-weight:600}
.fb-dialog :is(input,select,textarea){display:block;width:100%;min-width:0;margin-top:4px;padding:9px 11px;font:inherit;font-size:16px;color:inherit;background:var(--surface-muted);border:1px solid var(--border);border-radius:10px}
.fb-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
.fb-msg{margin:10px 0 0;font-size:13px;color:var(--danger)}
.fb-trap{position:absolute;left:-9999px}
@media(min-width:721px){.bottom-strip{padding-inline:64px}}
@media(max-width:720px){.bottom-strip{padding-bottom:112px}}
</style>`);

document.body.insertAdjacentHTML("beforeend", `
<div class="fb-dock">
  <button type="button" class="fb-btn" id="fbInstall" aria-label="Install app" title="Install app">${svg("M12 3v12M7 10l5 5 5-5M5 21h14")}</button>
  <button type="button" class="fb-btn main" id="fbOpen" aria-label="Send feedback" title="Feedback">${svg("M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z")}</button>
</div>
<div class="fb-toast hidden" id="fbToast" role="status"></div>
<dialog class="fb-dialog" id="fbDialog" aria-labelledby="fbTitle">
  <form id="fbForm">
    <h2 id="fbTitle">Send feedback</h2>
    <label>Category<select name="category"><option>Bug Report</option><option>Suggestion</option><option>Complaint</option><option>Other</option></select></label>
    <label>Message<textarea name="message" rows="4" minlength="10" maxlength="2000" required></textarea></label>
    <label>Name (optional)<input name="name" maxlength="80" autocomplete="name"></label>
    <label>Email (optional)<input name="email" type="email" maxlength="120" autocomplete="email"></label>
    <label>Screenshots (optional, up to 3)<input name="shots" type="file" accept="image/*" multiple></label>
    <input class="fb-trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <p class="fb-msg" id="fbError" role="alert"></p>
    <div class="fb-actions"><button type="button" class="btn btn-secondary" id="fbCancel">Cancel</button><button class="btn btn-primary" id="fbSend">Send</button></div>
  </form>
  <div id="fbDone" class="hidden" role="status">
    <h2>Feedback sent</h2><p>Thank you. It reached the admin inbox.</p>
    <div class="fb-actions"><button type="button" class="btn btn-primary" id="fbClose">Close</button></div>
  </div>
</dialog>`);

const $ = (id) => document.getElementById(id);
const dialog = $("fbDialog"), form = $("fbForm");
let openedAt = 0;

$("fbOpen").addEventListener("click", () => {
  form.classList.remove("hidden");
  $("fbDone").classList.add("hidden");
  $("fbError").textContent = "";
  openedAt = Date.now();
  dialog.showModal();
});
$("fbCancel").addEventListener("click", () => dialog.close());
$("fbClose").addEventListener("click", () => dialog.close());

let installEvent = null, toastTimer;
const toast = (text) => {
  $("fbToast").textContent = text;
  $("fbToast").classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("fbToast").classList.add("hidden"), 6000);
};
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) $("fbInstall").classList.add("hidden");
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvent = e; });
window.addEventListener("appinstalled", () => $("fbInstall").classList.add("hidden"));
$("fbInstall").addEventListener("click", async () => {
  if (!installEvent) {
    toast("Open your browser menu and choose “Install app” or “Add to Home screen”. On iPhone, use Share.");
    return;
  }
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
});

async function compress(file) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  for (let side = 1280; side >= 480; side -= 160) {
    const scale = Math.min(1, side / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", 0.7);
    if (url.length <= MAX_SHOT) return url;
  }
  throw new Error("too-large");
}

function environment() {
  const ua = navigator.userAgent;
  const brand = navigator.userAgentData?.brands?.find((b) => !/Not|Chromium/.test(b.brand))?.brand;
  const browser = brand || (/Edg/.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Unknown");
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Unknown";
  const deviceType = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "Tablet" : /Mobi|iPhone/.test(ua) ? "Mobile" : "Desktop";
  return { deviceType, browser, os };
}

const lastSent = () => { try { return Number(localStorage.getItem("bd_feedback_sent")) || 0; } catch { return 0; } };

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const fields = form.elements;
  const error = $("fbError");
  const message = fields.message.value.trim();
  const files = [...fields.shots.files];
  error.textContent = "";

  if (fields.website.value) return dialog.close();
  if (message.length < 10) return void (error.textContent = "Write at least 10 characters.");
  if (files.length > 3) return void (error.textContent = "Attach no more than 3 screenshots.");
  if (Date.now() - openedAt < 3000 || Date.now() - lastSent() < 60000) return void (error.textContent = "Please wait a moment before sending.");
  if (!navigator.onLine) return void (error.textContent = "You are offline.");

  $("fbSend").disabled = true;
  try {
    const images = await Promise.all(files.map(compress));
    const ref = doc(collection(db, "feedback"));
    const batch = writeBatch(db);
    batch.set(ref, {
      category: fields.category.value,
      message,
      name: fields.name.value.trim(),
      email: fields.email.value.trim(),
      status: "new",
      createdAt: serverTimestamp(),
      hasScreenshot: images.length > 0,
      ...environment()
    });
    if (images.length) batch.set(doc(db, "feedbackShots", ref.id), { images });
    batch.set(doc(db, "feedbackThrottle", "global"), { lastId: ref.id, lastAt: serverTimestamp() });
    await batch.commit();
    try { localStorage.setItem("bd_feedback_sent", String(Date.now())); } catch {}
    form.reset();
    form.classList.add("hidden");
    $("fbDone").classList.remove("hidden");
  } catch (e) {
    console.error(e);
    error.textContent = e.code === "permission-denied"
      ? "Could not send right now. Try again in 20 seconds."
      : "Could not send. Check your screenshots and connection.";
  } finally {
    $("fbSend").disabled = false;
  }
});
