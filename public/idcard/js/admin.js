import {
  auth,
  rtdb,
  ref,
  update,
  push,
  signOut,
  STATUS_LABELS,
  cardFrontHtml,
  cardBackHtml,
  printCardSheet,
  esc,
  formatDate,
  qrDataUrl,
  verificationUrl,
  staffKey,
  isAdminUser,
} from "/idcard/js/common.js";
import { onAuthStateChanged, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/11.7.1/firebase-auth.js";
import { onValue } from "https://www.gstatic.com/firebasejs/11.7.1/firebase-database.js";

const $ = (selector) => document.querySelector(selector);
const state = { apps: {}, selectedUid: null, audit: {}, card: null, listening: false };
const loadingScreen = $("#loading-screen");
const adminApp = $("#admin-app");
const adminLogin = $("#admin-login");
// True while the admin form is signing in, so the auth listener does not redirect a non-admin mid-check.
let adminLoginPending = false;

function showLoadingScreen() {
  loadingScreen.hidden = false;
  adminApp.hidden = true;
  adminLogin.hidden = true;
}

function showLogin(message) {
  loadingScreen.hidden = true;
  adminApp.hidden = true;
  adminLogin.hidden = false;
  $("#admin-email").hidden = true;
  $("#sign-out").hidden = true;
  const el = $("#login-notice");
  // Without a message, leave any existing notice (e.g. a 403) in place.
  if (message) {
    el.hidden = false;
    el.className = "notice error";
    el.textContent = message;
  }
}

function showDashboard(user) {
  loadingScreen.hidden = true;
  adminLogin.hidden = true;
  adminApp.hidden = false;
  const pill = $("#admin-email");
  pill.hidden = false;
  pill.textContent = user.email;
  $("#sign-out").hidden = false;
}

function fmt(ms) {
  return ms ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" }).format(new Date(ms)) : "—";
}

function flash(text, tone = "ok") {
  const el = $("#notice");
  el.hidden = false;
  el.className = `notice ${tone}`;
  el.textContent = text;
  clearTimeout(flash.timer);
  flash.timer = setTimeout(() => (el.hidden = true), 4000);
}

function setDecisionMessage(text, tone = "error") {
  const el = $("#decision-message");
  el.textContent = text;
  el.className = `form-message ${tone}`;
}

function listedApps() {
  const status = $("#filter-status").value;
  const q = $("#search").value.trim().toLowerCase();
  return Object.entries(state.apps)
    .map(([uid, app]) => ({ uid, ...app }))
    .filter((app) => !status || app.status === status)
    .filter((app) => {
      if (!q) return true;
      const d = app.details ?? {};
      return [d.surname, d.otherNames, d.staffNumber].some((v) => (v ?? "").toLowerCase().includes(q));
    })
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

function renderQueue() {
  const apps = listedApps();
  const ul = $("#queue");
  ul.innerHTML = apps
    .map((app) => {
      const d = app.details ?? {};
      const name = `${(d.surname ?? "—").toUpperCase()}, ${d.otherNames ?? ""}`;
      return `<li><button type="button" class="queue-item ${app.uid === state.selectedUid ? "selected" : ""}" data-uid="${esc(app.uid)}">
        <span class="q-name">${esc(name)}</span>
        <span class="q-meta">${esc(d.staffNumber ?? "No staff number")}</span>
        <span class="badge s-${esc(app.status)}">${esc(STATUS_LABELS[app.status] ?? app.status)}</span>
      </button></li>`;
    })
    .join("");
  $("#queue-empty").hidden = apps.length > 0;
  ul.querySelectorAll("[data-uid]").forEach((btn) =>
    btn.addEventListener("click", () => selectApp(btn.dataset.uid)),
  );
}

async function selectApp(uid) {
  state.selectedUid = uid;
  renderQueue();
  const app = state.apps[uid];
  if (!app) return;
  $("#detail-empty").hidden = true;
  $("#detail").hidden = false;

  const d = app.details ?? {};
  $("#d-name").textContent = `${d.otherNames ?? ""} ${d.surname ?? ""}`.trim();
  $("#d-meta").textContent = `Applicant uid ${uid.slice(0, 8)}… · Updated ${fmt(app.updatedAt)}`;
  const badge = $("#d-status");
  badge.textContent = STATUS_LABELS[app.status] ?? app.status;
  badge.className = `badge s-${app.status}`;
  $("#d-staff").textContent = d.staffNumber ?? "—";
  $("#d-blood").textContent = d.bloodGroup ?? "—";
  $("#d-designation").textContent = d.designation ?? "—";
  $("#d-department").textContent = d.department ?? "—";
  $("#d-phone").textContent = d.phone ?? "—";
  $("#d-email").textContent = d.institutionalEmail ?? "—";
  setImage("#d-photo", d.photo);
  setImage("#d-signature", d.signature);

  const note = $("#d-note");
  note.hidden = !app.feedback;
  note.textContent = app.feedback ? `Latest note: ${app.feedback}` : "";

  const qr = app.verificationToken ? await qrDataUrl(verificationUrl(app.verificationToken)) : null;
  const data = {
    surname: (d.surname ?? "").toUpperCase(),
    otherNames: (d.otherNames ?? "").toUpperCase(),
    staffNumber: d.staffNumber,
    designation: (d.designation ?? "").toUpperCase(),
    department: (d.department ?? "").toUpperCase(),
    bloodGroup: d.bloodGroup,
    issuedDate: app.issuedAt ? formatDate(app.issuedAt) : null,
    photo: d.photo,
    signature: d.signature,
  };
  $("#d-front").innerHTML = cardFrontHtml(data);
  $("#d-back").innerHTML = cardBackHtml(qr);
  state.card = app.status === "APPROVED" ? { data, qr } : null;
  $("#d-print-actions").hidden = !state.card;
  $("#d-print-hint").hidden = !state.card;

  renderDecisions(app);
  renderAudit(uid);
}

function setImage(selector, src) {
  const img = $(selector);
  img.src = src ?? "";
  img.hidden = !src;
}

function renderDecisions(app) {
  const s = app.status;
  $("#approve").hidden = s !== "SUBMITTED";
  $("#changes-form").hidden = s !== "SUBMITTED";
  $("#reject-form").hidden = s !== "SUBMITTED";
  $("#delete").hidden = false;
  $("#revoke").hidden = s !== "APPROVED";
  $("#reinstate").hidden = s !== "REVOKED";
  $("#decisions").querySelector("h3").hidden = s === "APPROVED" || s === "REVOKED" || s === "SUBMITTED";
  setDecisionMessage("");
}

function renderAudit(uid) {
  const entries = Object.values(state.audit)
    .filter((entry) => entry.applicationId === uid)
    .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
    .slice(0, 10);
  $("#audit").innerHTML = entries.length
    ? entries
        .map(
          (e) => `<li><strong>${esc(e.action.replace(/_/g, " "))}</strong>${e.note ? ` — ${esc(e.note)}` : ""}
            <span class="muted">· ${esc(e.actorEmail)} · ${esc(fmt(e.at))}</span></li>`,
        )
        .join("")
    : `<li class="muted">No actions recorded yet.</li>`;
}

function auditEntry(action, note) {
  return {
    applicationId: state.selectedUid,
    action,
    note: note ?? null,
    actorEmail: auth.currentUser?.email ?? "",
    at: Date.now(),
  };
}

async function decide(updates, action, note, successText) {
  const uid = state.selectedUid;
  const key = push(ref(rtdb, "idcard/audit")).key;
  updates[`idcard/applications/${uid}/decidedAt`] = Date.now();
  updates[`idcard/audit/${key}`] = auditEntry(action, note);
  try {
    await update(ref(rtdb), updates);
    flash(successText);
  } catch (error) {
    setDecisionMessage(
      error?.code === "PERMISSION_DENIED"
        ? "Permission denied. Only the ID Card admins can make this decision."
        : "Could not save the decision. Check your connection and try again.",
    );
  }
}

async function approve() {
  const uid = state.selectedUid;
  const app = state.apps[uid];
  if (app?.status !== "SUBMITTED") return setDecisionMessage("Only submitted applications can be approved.");
  const d = app.details ?? {};
  const token = app.verificationToken ?? crypto.randomUUID();
  const issuedAt = app.issuedAt ?? Date.now();
  const base = `idcard/applications/${uid}`;

  const updates = {
    [`${base}/status`]: "APPROVED",
    [`${base}/issuedAt`]: issuedAt,
    [`${base}/verificationToken`]: token,
    [`${base}/feedback`]: null,
    [`${base}/reinstatedAt`]: null,
    [`idcard/verify/${token}`]: {
      status: "APPROVED",
      fullName: `${d.otherNames ?? ""} ${d.surname ?? ""}`.trim().toUpperCase(),
      staffNumber: d.staffNumber ?? "",
      designation: (d.designation ?? "").toUpperCase(),
      department: (d.department ?? "").toUpperCase(),
      issuedAt,
      photo: d.photo ?? null,
    },
  };
  await decide(updates, "APPROVED", null, "Application approved. The card and QR code are now live.");
}

async function requestChanges(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const note = form.elements.note.value.trim();
  if (note.length < 10) return setDecisionMessage("Please write at least 10 characters.");
  if (state.apps[state.selectedUid]?.status !== "SUBMITTED") return setDecisionMessage("Only submitted applications can receive change requests.");
  await decide(
    {
      [`idcard/applications/${state.selectedUid}/status`]: "CHANGES_REQUESTED",
      [`idcard/applications/${state.selectedUid}/feedback`]: note,
    },
    "CHANGES_REQUESTED",
    note,
    "Change request sent. The applicant can now edit and resubmit.",
  );
  form.reset();
}

async function reject(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const note = form.elements.note.value.trim();
  if (note.length < 10) return setDecisionMessage("Please write at least 10 characters.");
  if (state.apps[state.selectedUid]?.status !== "SUBMITTED") return setDecisionMessage("Only submitted applications can be rejected.");
  await decide(
    {
      [`idcard/applications/${state.selectedUid}/status`]: "REJECTED",
      [`idcard/applications/${state.selectedUid}/feedback`]: note,
    },
    "REJECTED",
    note,
    "Application rejected.",
  );
  form.reset();
}

async function setRevocation(status) {
  const uid = state.selectedUid;
  const app = state.apps[uid];
  const token = app?.verificationToken;
  const updates = {
    [`idcard/applications/${uid}/status`]: status,
    [`idcard/applications/${uid}/reinstatedAt`]: status === "APPROVED" ? Date.now() : null,
  };
  if (token) updates[`idcard/verify/${token}/status`] = status;
  const isRevoke = status === "REVOKED";
  if (isRevoke ? app?.status !== "APPROVED" : app?.status !== "REVOKED") {
    return setDecisionMessage("This action is not available for the current status.");
  }
  await decide(
    updates,
    isRevoke ? "REVOKED" : "REINSTATED",
    null,
    isRevoke ? "Card revoked. Verification now shows it as revoked." : "Card reinstated and active again.",
  );
}

async function deleteApplication() {
  const uid = state.selectedUid;
  const app = state.apps[uid];
  if (!app) return setDecisionMessage("No application selected.");

  if (!confirm("Delete this application permanently? The applicant will be able to apply again afterwards.")) return;

  const updates = { [`idcard/applications/${uid}`]: null };
  if (app.verificationToken) updates[`idcard/verify/${app.verificationToken}`] = null;

  try {
    await update(ref(rtdb), updates);
  } catch (error) {
    console.error("Delete failed:", error);
    setDecisionMessage(
      error?.code === "PERMISSION_DENIED"
        ? "Permission denied: only the Registry admins can delete applications. Make sure you are signed in with an admin account."
        : `Delete failed: ${error?.message || "unknown error"}`,
      "error",
    );
    return;
  }

  if (app.details?.staffNumber) {
    try {
      await update(ref(rtdb), { [`idcard/staffIndex/${staffKey(app.details.staffNumber)}`]: null });
    } catch (error) {
      console.warn("Staff number index cleanup failed:", error);
    }
  }

  state.selectedUid = null;
  $("#detail-empty").hidden = false;
  $("#detail").hidden = true;
  renderQueue();
  flash("Application deleted. The applicant can now apply again.");
}


function bind() {
  $("#filter-status").addEventListener("change", renderQueue);
  $("#search").addEventListener("input", renderQueue);
  $("#approve").addEventListener("click", approve);
  $("#changes-form").addEventListener("submit", requestChanges);
  $("#reject-form").addEventListener("submit", reject);
  $("#delete").addEventListener("click", deleteApplication);
  $("#revoke").addEventListener("click", () => setRevocation("REVOKED"));
  $("#reinstate").addEventListener("click", () => setRevocation("APPROVED"));
  $("#admin-print-cr80").addEventListener("click", () => {
    if (state.card) printCardSheet(state.card.data, state.card.qr);
  });
  $("#sign-out").addEventListener("click", async () => {
    await signOut(auth);
    window.location.href = "/idcard/admin/";
  });

  $("#form-admin").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const { email, password } = Object.fromEntries(new FormData(form));
    form.querySelectorAll("button, input").forEach((el) => (el.disabled = true));
    adminLoginPending = true;
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!isAdminUser(credential.user)) {
        await signOut(auth);
        showLogin("403 Forbidden: this email is not an authorised ID Card admin.");
      }
      // Success is handled by onAuthStateChanged below.
    } catch (error) {
      const map = {
        "auth/invalid-credential": "Invalid email or password.",
        "auth/wrong-password": "Invalid email or password.",
        "auth/user-not-found": "Invalid email or password.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
        "auth/network-request-failed": "Network error. Please try again.",
      };
      showLogin(map[error?.code] ?? "Something went wrong. Please try again.");
    } finally {
      adminLoginPending = false;
      form.querySelectorAll("button, input").forEach((el) => (el.disabled = false));
    }
  });
}

bind();
showLoadingScreen();

onAuthStateChanged(auth, (user) => {
  if (!user) {
    showLogin();
    return;
  }
  if (!isAdminUser(user)) {
    if (adminLoginPending) return; // the form handler signs them out and shows 403
    // A staff member is signed in — send them to their own dashboard.
    window.location.replace("/idcard/dashboard/");
    return;
  }
  showDashboard(user);
  if (state.listening) return;
  state.listening = true;

  onValue(ref(rtdb, "idcard/applications"), (snapshot) => {
    state.apps = snapshot.val() ?? {};
    renderQueue();
    if (state.selectedUid) selectApp(state.selectedUid);
  });
  onValue(ref(rtdb, "idcard/audit"), (snapshot) => {
    state.audit = snapshot.val() ?? {};
    if (state.selectedUid) renderAudit(state.selectedUid);
  });
});

