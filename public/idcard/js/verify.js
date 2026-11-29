import { rtdb, ref, get, esc, formatDate } from "/idcard/js/common.js";

const result = document.getElementById("result");
const loadingScreen = document.getElementById("loading-screen");
const appElement = document.getElementById("app");

function showLoading() {
  loadingScreen.hidden = false;
  result.innerHTML = `<p class="hint">Checking card…</p>`;
}

function hideLoading() {
  loadingScreen.hidden = true;
  result.hidden = false;
}

const token = decodeURIComponent(window.location.pathname.split("/").filter(Boolean).pop() ?? "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function invalid() {
  result.innerHTML = `
    <div class="verify-banner invalid" role="alert">
      <p class="big">INVALID OR UNRECOGNIZED ID CARD</p>
      <p>This verification code does not match any issued Crawford University staff ID card.</p>
    </div>`;
}

function revoked() {
  result.innerHTML = `
    <div class="verify-banner revoked" role="alert">
      <p class="big">CARD REVOKED — DO NOT ACCEPT</p>
      <p>Report to the ID Card Unit.</p>
    </div>`;
}

function valid(record) {
  result.innerHTML = `
    <div class="verify-banner valid" role="status">
      <p class="big">VALID CRAWFORD UNIVERSITY STAFF ID</p>
      <p>Card status: ACTIVE</p>
    </div>
    <div class="verify-card">
      <div class="verify-photo">${record.photo ? `<img src="${esc(record.photo)}" alt="Passport photograph">` : ""}</div>
      <dl class="facts">
        <div><dt>Full name</dt><dd>${esc(record.fullName)}</dd></div>
        <div><dt>Staff no.</dt><dd>${esc(record.staffNumber)}</dd></div>
        <div><dt>Designation</dt><dd>${esc(record.designation)}</dd></div>
        <div><dt>Department</dt><dd>${esc(record.department)}</dd></div>
        <div><dt>Issue date</dt><dd>${esc(formatDate(record.issuedAt))}</dd></div>
      </dl>
    </div>`;
}

async function check() {
  showLoading();
  if (!UUID.test(token)) return invalid();
  try {
    const snapshot = await get(ref(rtdb, `idcard/verify/${token}`));
    const record = snapshot.val();
    if (!record) return invalid();
    if (record.status === "REVOKED") return revoked();
    if (record.status === "APPROVED") return valid(record);
    invalid();
  } catch {
    result.innerHTML = `<p class="banner error">Could not reach the verification service. Please try again.</p>`;
  } finally {
    hideLoading();
  }
}

check();
