import {
  auth,
  rtdb,
  ref,
  get,
  update,
  push,
  signOut,
  DEPARTMENT_GROUPS,
  DEPARTMENT_OPTIONS,
  BLOOD_GROUPS,
  OTHER,
  STATUS_LABELS,
  cardFrontHtml,
  cardBackHtml,
  printCardSheet,
  esc,
  formatDate,
  staffKey,
  qrDataUrl,
  verificationUrl,
  replaceRegistry,
  cropRect,
  PASSPORT_W,
  PASSPORT_H,
  MIN_PHOTO_WIDTH,
  removeLightBackground,
  readFileAsDataUrl,
  loadImage,
} from "/idcard/js/common.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.7.1/firebase-auth.js";
import { onValue } from "https://www.gstatic.com/firebasejs/11.7.1/firebase-database.js";

const $ = (selector) => document.querySelector(selector);
const form = $("#application");
const EDITABLE = ["DRAFT", "CHANGES_REQUESTED"];
const MAX_PHOTO_CHARS = 290000;
const MAX_SIGNATURE_CHARS = 95000;

const loadingScreen = document.getElementById("loading-screen");
const appElement = document.getElementById("app");

function showLoadingScreen() {
  loadingScreen.hidden = false;
  appElement.hidden = true;
}

function hideLoadingScreen() {
  loadingScreen.hidden = true;
  appElement.hidden = false;
}

const state = {
  uid: null,
  app: null,
  loaded: false,
  editable: false,
  photo: null,
  photoSource: null,
  signature: null,
  sigMode: "draw",
  drawing: false,
  lastPoint: null,
};

showLoadingScreen();

populateSelects();

function populateSelects() {
  const dept = form.elements.departmentChoice;
  for (const group of DEPARTMENT_GROUPS) {
    const og = document.createElement("optgroup");
    og.label = replaceRegistry(group.label);
    for (const option of group.options) {
      const opt = new Option(replaceRegistry(option), option);
      og.append(opt);
    }
    dept.append(og);
  }
  dept.append(new Option("Other (Not Listed — Enter Manually)", OTHER));

  const blood = form.elements.bloodGroup;
  for (const group of BLOOD_GROUPS) blood.append(new Option(replaceRegistry(group), group));
}

function setMessage(text, tone = "error") {
  const el = $("#form-message");
  el.textContent = text;
  el.className = `form-message ${tone}`;
}

function val(name) {
  return (form.elements[name]?.value ?? "").trim();
}

function collect() {
  const prefix = val("staffPrefix").toUpperCase();
  const year = val("staffYear");
  const serial = val("staffSerial");
  const choice = val("departmentChoice");
  return {
    surname: val("surname").toUpperCase(),
    otherNames: val("otherNames").toUpperCase(),
    staffNumber: prefix && year && serial ? `${prefix}/${year}/${serial}` : "",
    designation: val("designation").toUpperCase(),
    department: choice === OTHER ? val("departmentOther").toUpperCase() : choice,
    departmentChoice: choice,
    bloodGroup: val("bloodGroup"),
    phone: val("phone"),
    institutionalEmail: val("institutionalEmail").toLowerCase(),
    photo: state.photo,
    signature: state.signature,
  };
}

function validate(v, final) {
  const nameRe = /^[A-Za-z][A-Za-z .'-]*$/;
  const checks = [
    [v.surname, (x) => x.length >= 2 && x.length <= 40 && nameRe.test(x), "Surname: 2 to 40 letters (spaces, . ' - allowed)."],
    [v.otherNames, (x) => x.length >= 2 && x.length <= 60 && nameRe.test(x), "Other names: 2 to 60 letters (spaces, . ' - allowed)."],
    [v.staffNumber, (x) => /^[A-Z]{1,3}\/\d{2}\/\d{4}$/.test(x), "Staff number must follow PREFIX / YEAR / SERIAL, e.g. A / 08 / 0089."],
    [v.designation, (x) => x.length >= 2 && x.length <= 60, "Designation: 2 to 60 characters."],
    [v.department, (x) => x.length >= 2 && x.length <= 60, "Select your department or enter your unit name."],
    [v.bloodGroup, (x) => BLOOD_GROUPS.includes(x), "Select a valid blood group."],
    [v.phone, (x) => /^\+?[0-9 ()-]{7,20}$/.test(x), "Enter a valid phone number."],
    [v.institutionalEmail, (x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x), "Enter a valid email address."],
  ];

  if (v.departmentChoice && v.departmentChoice !== OTHER && !DEPARTMENT_OPTIONS.includes(v.departmentChoice)) {
    return "Select a department from the list.";
  }

  for (const [value, test, message] of checks) {
    if (!final && !value) continue;
    if (!test(value)) return message;
  }

  if (final) {
    if (!v.photo) return "Upload your passport photograph.";
    if (!v.signature) return "Provide your signature (draw it or upload an image).";
  }
  if (v.photo && v.photo.length > MAX_PHOTO_CHARS) return "Passport photograph is too large. Try a smaller image.";
  if (v.signature && v.signature.length > MAX_SIGNATURE_CHARS) return "Signature image is too large. Draw it again.";
  return null;
}

function buildDetails(v) {
  const details = {};
  const put = (key, value) => {
    if (value) details[key] = value;
  };
  put("surname", v.surname);
  put("otherNames", v.otherNames);
  put("staffNumber", v.staffNumber);
  put("designation", v.designation);
  put("department", v.department);
  put("bloodGroup", v.bloodGroup);
  put("phone", v.phone);
  put("institutionalEmail", v.institutionalEmail);
  put("photo", v.photo);
  put("signature", v.signature);
  return details;
}

async function save(mode) {
  const final = mode === "submit";
  const values = collect();
  const error = validate(values, final);
  if (error) {
    setMessage(error);
    return;
  }
  if (state.app && !EDITABLE.includes(String(state.app.status).toUpperCase())) {
    setMessage("You already have an application on file. Its status is shown above.");
    return;
  }

  setBusy(true);
  try {
    const base = `idcard/applications/${state.uid}`;
    const updates = {};
    const existing = state.app;

    if (values.staffNumber) {
      const key = staffKey(values.staffNumber);
      const taken = await get(ref(rtdb, `idcard/staffIndex/${key}`));
      if (taken.exists() && taken.val() !== state.uid) {
        setMessage("This staff number is already registered to another application.");
        return;
      }
      updates[`idcard/staffIndex/${key}`] = state.uid;
      const previous = existing?.details?.staffNumber;
      if (previous && previous !== values.staffNumber) {
        updates[`idcard/staffIndex/${staffKey(previous)}`] = null;
      }
    }

    updates[`${base}/details`] = buildDetails(values);
    if (!existing) {
      updates[`${base}/status`] = final ? "SUBMITTED" : "DRAFT";
    } else if (final) {
      updates[`${base}/status`] = "SUBMITTED";
    }
    if (final) updates[`${base}/submittedAt`] = Date.now();

    await update(ref(rtdb), updates);
    setMessage(final ? "Application submitted. Editing is locked until the ID Card Unit responds." : "Draft saved.", "ok");
  } catch (error) {
    setMessage(
      error?.code === "PERMISSION_DENIED"
        ? "This application is locked and can no longer be edited."
        : "Could not save. Check your connection and try again.",
    );
  } finally {
    setBusy(false);
  }
}

function setBusy(busy) {
  for (const el of form.querySelectorAll("button, input, select")) el.disabled = busy || !state.editable;
}

function refreshPreview() {
  const v = collect();
  $("#preview-front").innerHTML = cardFrontHtml({
    surname: v.surname,
    otherNames: v.otherNames,
    staffNumber: v.staffNumber,
    designation: v.designation,
    department: v.department,
    bloodGroup: v.bloodGroup,
    photo: v.photo,
    signature: v.signature,
  });
  $("#preview-back").innerHTML = cardBackHtml(null);
}

function populateForm(details) {
  if (!details) return;
  form.elements.surname.value = details.surname ?? "";
  form.elements.otherNames.value = details.otherNames ?? "";
  form.elements.designation.value = details.designation ?? "";
  form.elements.phone.value = details.phone ?? "";
  form.elements.institutionalEmail.value = details.institutionalEmail ?? "";
  form.elements.bloodGroup.value = details.bloodGroup ?? "";

  const [prefix = "", year = "", serial = ""] = (details.staffNumber ?? "").split("/");
  form.elements.staffPrefix.value = prefix;
  form.elements.staffYear.value = year;
  form.elements.staffSerial.value = serial;

  const savedDept = details.department === "ID Card Unit" ? "Registry" : details.department;
  if (savedDept && DEPARTMENT_OPTIONS.includes(savedDept)) {
    form.elements.departmentChoice.value = savedDept;
  } else if (details.department) {
    form.elements.departmentChoice.value = "OTHER";
    form.elements.departmentOther.value = details.department;
  }
  toggleOther();

  if (details.photo) {
    state.photo = details.photo;
    loadImage(details.photo).then((img) => {
      const canvas = $("#photo-canvas");
      canvas.getContext("2d").drawImage(img, 0, 0, 600, 800);
      canvas.hidden = false;
    });
  }
  if (details.signature) {
    state.signature = details.signature;
    drawSignatureImage(details.signature);
  }
}

function toggleOther() {
  $("#other-wrap").hidden = form.elements.departmentChoice.value !== "OTHER";
}

function drawSignatureImage(dataUrl) {
  loadImage(dataUrl).then((img) => {
    const canvas = $("#sig-canvas");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight, 1);
    ctx.drawImage(img, 0, 0, img.naturalWidth * scale, img.naturalHeight * scale);
    $("#sig-state").textContent = "Signature captured";
  });
}

function renderTimeline(app, status) {
  const el = $("#timeline");
  if (!app) {
    el.hidden = true;
    return;
  }
  const rows = [];
  if (app.submittedAt) rows.push(["Submitted", formatDate(app.submittedAt)]);
  if (app.decidedAt) rows.push(["Last decision", formatDate(app.decidedAt)]);
  if (status === "APPROVED" && app.issuedAt) rows.push(["Card issued", formatDate(app.issuedAt)]);
  if (app.reinstatedAt) rows.push(["Reinstated", formatDate(app.reinstatedAt)]);
  el.hidden = false;
  el.innerHTML = `<h2>Application history</h2>
    <ul class="timeline-list">
      <li><strong>Current status:</strong> ${esc(STATUS_LABELS[status] ?? status)}</li>
      ${rows.map(([label, value]) => `<li><strong>${esc(label)}:</strong> ${esc(value)}</li>`).join("")}
    </ul>`;
}

function renderStatus(app) {
  const status = String(app?.status ?? "DRAFT").toUpperCase();
  state.editable = !app || EDITABLE.includes(status);

  const badge = $("#status-badge");
  badge.textContent = STATUS_LABELS[status];
  badge.className = `badge s-${status}`;
  $("#status-line").textContent = app
    ? status === "APPROVED"
      ? app.reinstatedAt
        ? `Card reinstated on ${formatDate(app.reinstatedAt)} · Active`
        : `Application approved on ${app.issuedAt ? formatDate(app.issuedAt) : "—"} · Active`
      : `Application status: ${STATUS_LABELS[status]}`
    : "Fill in your details below to apply for your staff ID card.";

  const feedback = $("#feedback");
  feedback.hidden = true;
  if (status === "CHANGES_REQUESTED" && app?.feedback) {
    feedback.hidden = false;
    feedback.className = "banner warn";
    feedback.innerHTML = `<strong>The ID Card Unit has requested changes:</strong><br>${esc(app.feedback)}<br><span class="hint">Update the fields below and resubmit.</span>`;
  } else if (status === "APPROVED" && app?.reinstatedAt) {
    feedback.hidden = false;
    feedback.className = "banner info";
    feedback.innerHTML = `<strong>Your ID card was reinstated.</strong><br>Your card is active again as of ${esc(formatDate(app.reinstatedAt))}.`;
  } else if (status === "APPROVED") {
    feedback.hidden = false;
    feedback.className = "banner info";
    feedback.innerHTML = `<strong>Your application was approved.</strong><br>Your ID card was issued on ${esc(app?.issuedAt ? formatDate(app.issuedAt) : "—")} and is active.`;
  } else if (status === "SUBMITTED") {
    feedback.hidden = false;
    feedback.className = "banner info";
    feedback.textContent = "Your application is with the ID Card Unit. Editing is locked until a decision is made.";
  }

  const closed = $("#closed");
  closed.hidden = true;
  if (status === "REJECTED") {
    closed.hidden = false;
    closed.innerHTML = `<strong>This application was rejected.</strong>${app?.feedback ? `<br><strong>Reason:</strong> ${esc(app.feedback)}` : "<br>No reason was provided."}<br>Contact the ID Card Unit for assistance.`;
  } else if (status === "REVOKED") {
    closed.hidden = false;
    closed.innerHTML = "<strong>Application status: CARD REVOKED</strong><br>Your issued ID card is no longer active. Please contact the ID Card Unit.";
  }

  const showCard = status === "APPROVED" && app?.verificationToken && app?.issuedAt;
  $("#approved").hidden = !showCard;
  if (showCard) renderApproved(app);
  renderTimeline(app, status);

  form.hidden = !(state.editable || status === "SUBMITTED");
  $("#fields").disabled = !state.editable;
  $("#submit-btn").hidden = !state.editable;
  $("#save-draft").hidden = !state.editable;
  $("#preview-front").closest("aside").hidden = status === "APPROVED" || status === "REVOKED" ? true : false;
}

async function renderApproved(app) {
  const d = app.details ?? {};
  const qr = await qrDataUrl(verificationUrl(app.verificationToken));
  const data = {
    surname: d.surname,
    otherNames: d.otherNames,
    staffNumber: d.staffNumber,
    designation: d.designation,
    department: d.department,
    bloodGroup: d.bloodGroup,
    issuedDate: formatDate(app.issuedAt),
    photo: d.photo,
    signature: d.signature,
  };
  state.card = { data, qr };
  $("#final-front").innerHTML = cardFrontHtml(data);
  $("#final-back").innerHTML = cardBackHtml(qr);
  const link = $("#verify-link");
  link.href = verificationUrl(app.verificationToken);
  link.textContent = verificationUrl(app.verificationToken);
}

function printCard() {
  if (!state.card) return;
  printCardSheet(state.card.data, state.card.qr);
}

function bindFormEvents() {
  form.addEventListener("input", () => refreshPreview());
  form.elements.departmentChoice.addEventListener("change", () => {
    toggleOther();
    refreshPreview();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    save("submit");
  });
  $("#save-draft").addEventListener("click", () => save("draft"));
  $("#sign-out").addEventListener("click", async () => {
    await signOut(auth);
    window.location.href = "/idcard/";
  });

  $("#print-cr80").addEventListener("click", () => printCard());
}

function bindPhoto() {
  const input = $("#photo-input");
  const canvas = $("#photo-canvas");
  const controls = $("#photo-controls");
  const error = $("#photo-error");

  const renderCrop = () => {
    if (!state.photoSource) return;
    const img = state.photoSource;
    const zoom = Number($("#zoom").value);
    const ox = Number($("#offset-x").value);
    const oy = Number($("#offset-y").value);
    const ctx = canvas.getContext("2d");
    const { sx, sy, sw, sh } = cropRect(img.naturalWidth, img.naturalHeight, zoom, ox, oy);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 600, 800);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 600, 800);
    let quality = 0.9;
    let dataUrl = canvas.toDataURL("image/jpeg", quality);
    while (dataUrl.length > MAX_PHOTO_CHARS && quality > 0.5) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL("image/jpeg", quality);
    }
    state.photo = dataUrl;
    refreshPreview();
  };

  input.addEventListener("change", async () => {
    error.textContent = "";
    const file = input.files?.[0];
    if (!file) return;
    if (file.type && !["image/jpeg", "image/png"].includes(file.type) && !/\.(jpe?g|png)$/i.test(file.name)) {
      error.textContent = "Upload a JPG or PNG photograph.";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      error.textContent = "Photograph must be smaller than 8 MB.";
      return;
    }
    try {
      const img = await loadImage(await readFileAsDataUrl(file));
      if (img.naturalWidth < MIN_PHOTO_WIDTH) {
        error.textContent = `Photograph is too small. Use an image at least ${MIN_PHOTO_WIDTH}px wide.`;
        return;
      }
      state.photoSource = img;
      ["zoom"].forEach((id) => ($(`#${id}`).value = 1));
      $("#offset-x").value = 0;
      $("#offset-y").value = 0;
      controls.hidden = false;
      canvas.hidden = false;
      renderCrop();
    } catch (caught) {
      error.textContent = caught.message;
    }
  });

  for (const id of ["zoom", "offset-x", "offset-y"]) $(`#${id}`).addEventListener("input", renderCrop);

  $("#photo-remove").addEventListener("click", () => {
    state.photo = null;
    state.photoSource = null;
    input.value = "";
    controls.hidden = true;
    canvas.hidden = true;
    refreshPreview();
  });
}

function bindSignature() {
  const canvas = $("#sig-canvas");
  const ctx = canvas.getContext("2d");
  const pos = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    };
  };
  const commit = () => {
    let source = canvas;
    let dataUrl = canvas.toDataURL("image/png");
    for (let step = 0; dataUrl.length > MAX_SIGNATURE_CHARS && step < 6; step += 1) {
      const smaller = document.createElement("canvas");
      smaller.width = Math.max(320, Math.round(source.width * 0.8));
      smaller.height = Math.max(104, Math.round(source.height * 0.8));
      smaller.getContext("2d").drawImage(source, 0, 0, smaller.width, smaller.height);
      source = smaller;
      dataUrl = smaller.toDataURL("image/png");
    }
    state.signature = dataUrl;
    $("#sig-state").textContent = "Signature captured";
    refreshPreview();
  };

  canvas.addEventListener("pointerdown", (event) => {
    if (!state.editable || state.sigMode !== "draw") return;
    canvas.setPointerCapture(event.pointerId);
    state.drawing = true;
    state.lastPoint = pos(event);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!state.drawing) return;
    const point = pos(event);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "#111827";
    ctx.beginPath();
    ctx.moveTo(state.lastPoint.x, state.lastPoint.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    state.lastPoint = point;
  });
  const end = () => {
    if (!state.drawing) return;
    state.drawing = false;
    commit();
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointerleave", end);

  for (const button of document.querySelectorAll("[data-sig-mode]")) {
    button.addEventListener("click", () => {
      state.sigMode = button.dataset.sigMode;
      document.querySelectorAll("[data-sig-mode]").forEach((b) => b.classList.toggle("active", b === button));
      $("#sig-upload-wrap").hidden = state.sigMode !== "upload";
    });
  }

  $("#sig-input").addEventListener("change", async (event) => {
    const error = $("#sig-error");
    error.textContent = "";
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.type && !["image/jpeg", "image/png"].includes(file.type) && !/\.(jpe?g|png)$/i.test(file.name)) {
      error.textContent = "Upload a JPG or PNG image of your signature.";
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      error.textContent = "Signature image must be smaller than 4 MB.";
      return;
    }
    try {
      const img = await loadImage(await readFileAsDataUrl(file));
      const scale = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight, 1);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, img.naturalWidth * scale, img.naturalHeight * scale);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      removeLightBackground(pixels);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.putImageData(pixels, 0, 0);
      commit();
    } catch (caught) {
      error.textContent = caught.message;
    }
  });

  $("#sig-clear").addEventListener("click", () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    state.signature = null;
    $("#sig-state").textContent = "No signature yet";
    refreshPreview();
  });
}

bindFormEvents();
bindPhoto();
bindSignature();
refreshPreview();

onAuthStateChanged(auth, (user) => {
  if (!user) {
    try { localStorage.removeItem("idcard_session"); } catch (_) {}
    window.location.replace("/idcard/");
    return;
  }
  try { localStorage.setItem("idcard_session", "true"); } catch (_) {}
  hideLoadingScreen();
  state.uid = user.uid;
  $("#user-name").textContent = user.displayName || user.email;

  onValue(
    ref(rtdb, `idcard/applications/${user.uid}`),
    (snapshot) => {
      const app = snapshot.val();
      state.app = app;
      renderStatus(app);
      if (!state.loaded) {
        populateForm(app?.details);
        state.loaded = true;
      }
      refreshPreview();
    },
    (error) => {
      state.app = null;
      const banner = $("#feedback");
      banner.hidden = false;
      banner.className = "banner error";
      banner.textContent = "We could not load your application status. Please refresh the page. If this persists, contact the ID Card Unit.";
      console.error("Application read failed:", error);
    },
  );
});
