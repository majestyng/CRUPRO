import { auth, rtdb } from "/firebase-config.js";
import { ref, get, update, push } from "https://www.gstatic.com/firebasejs/11.7.1/firebase-database.js";
import { signOut } from "https://www.gstatic.com/firebasejs/11.7.1/firebase-auth.js";

export { auth, rtdb, ref, get, update, push, signOut };

export const ADMIN_EMAILS = ["folafeye@gmail.com", "majolat2000@gmail.com"];
export const PUBLIC_BASE = "https://crawfordpro.com.ng";
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const OTHER = "OTHER";

export const DEPARTMENT_GROUPS = [
  {
    label: "Administrative / Non-Academic Units",
    options: ["VC Office", "Registry", "Bursary", "Library", "Security"],
  },
  {
    label: "Academic Departments",
    options: [
      "English",
      "Acc & Finance",
      "Social Sciences",
      "Economics",
      "Pol Science & Int.",
      "Biological Sci",
      "Phys & Earth Sci",
      "Mass Comm",
      "Admin & Mgt",
      "Comp & Math",
    ],
  },
];

export const DEPARTMENT_OPTIONS = DEPARTMENT_GROUPS.flatMap((group) => group.options);

export const STATUS_LABELS = {
  DRAFT: "Draft",
  SUBMITTED: "Under review",
  CHANGES_REQUESTED: "Changes requested",
  APPROVED: "Approved · Active",
  REJECTED: "Rejected",
  REVOKED: "Card revoked",
};

export function isAdminUser(user) {
  return !!user && !!user.email && ADMIN_EMAILS.includes(user.email.toLowerCase());
}

export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[ch]);
}

export function verificationUrl(token) {
  return `${PUBLIC_BASE}/idcard/verify/${token}`;
}

export function formatDate(ms) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(ms));
}

export function staffKey(staffNumber) {
  return staffNumber.replace(/\//g, "_");
}

export function qrDataUrl(text) {
  const qr = qrcode(0, "H");
  qr.addData(text);
  qr.make();
  return qr.createDataURL(8, 1);
}

export function cardFrontHtml(d) {
  const field = (x, y, text, size = "3.2cqw", extra = "") =>
    `<span class="cv" style="left:${x};top:${y};font-size:${size};${extra}">${esc(text)}</span>`;
  return `
    <div class="card card-front">
      <img class="bg" src="/idcard/templates/front-template.jpeg" alt="">
      ${field("28.4%", "36.8%", d.surname, "3.2cqw", "max-width:44%")}
      ${field("28.7%", "49.5%", d.otherNames, "3.2cqw", "max-width:44%")}
      ${field("28.4%", "60.2%", d.staffNumber)}
      ${field("28.4%", "70.2%", d.designation, "3cqw", "max-width:44%")}
      ${field("28.4%", "82.8%", d.department, "3.2cqw", "max-width:44%")}
      <div class="sig" style="left:28.9%;top:89.7%;width:9.2%;height:9.5%">${d.signature ? `<img src="${esc(d.signature)}" alt="">` : ""}</div>
      ${field("61.5%", "95.6%", d.issuedDate ?? "", "3cqw")}
      ${field("92.7%", "94.7%", d.bloodGroup ?? "", "3.4cqw")}
      <div class="photo" style="left:73.9%;top:33.7%;width:21.3%;height:47.3%">${d.photo ? `<img src="${esc(d.photo)}" alt="">` : `<span>PHOTO</span>`}</div>
    </div>`;
}

export function cardBackHtml(qr) {
  return `
    <div class="card card-back">
      <img class="bg" src="/idcard/templates/back-template.jpeg" alt="">
      <div class="qr-box" style="left:71.1%;top:54.6%;width:21.1%;height:37.3%">
        ${qr ? `<img src="${esc(qr)}" alt="Verification QR code">` : `<span>QR code issued on approval</span>`}
      </div>
    </div>`;
}

export const PASSPORT_W = 600;
export const PASSPORT_H = 800;
export const MIN_PHOTO_WIDTH = 300;

export function cropRect(width, height, zoom, offsetX, offsetY) {
  const targetRatio = PASSPORT_W / PASSPORT_H;
  const sw = Math.min(width, height * targetRatio) / zoom;
  const sh = sw / targetRatio;
  const maxX = width - sw;
  const maxY = height - sh;
  return {
    sx: maxX / 2 + (offsetX / 100) * (maxX / 2),
    sy: maxY / 2 + (offsetY / 100) * (maxY / 2),
    sw,
    sh,
  };
}

export function removeLightBackground(imageData) {
  const pixels = imageData.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const luminance = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
    if (luminance >= 215) {
      pixels[i + 3] = 0;
    } else if (luminance > 150) {
      pixels[i + 3] = Math.round(((215 - luminance) / 65) * pixels[i + 3]);
    }
  }
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.readAsDataURL(file);
  });
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not read this image."));
    image.src = src;
  });
}
