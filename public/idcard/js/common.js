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
    options: ["VC Office", "ID Card Unit", "Bursary", "Library", "Security"],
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
  const field = (x, y, text, size = "3.05cqw", extra = "") =>
    `<span class="cv" style="left:${x};top:${y};font-size:${size};${extra}">${esc(text)}</span>`;
  return `
    <div class="card card-front">
      <img class="bg" src="/idcard/templates/front-template.jpeg" alt="">
      ${field("30.6%", "37.0%", d.surname, "3.15cqw", "max-width:38%")}
      ${field("30.6%", "48.8%", d.otherNames, "2.85cqw", "max-width:38%")}
      ${field("30.6%", "59.8%", d.staffNumber, "2.95cqw")}
      ${field("30.6%", "68.9%", d.designation, "2.85cqw", "max-width:38%")}
      ${field("30.6%", "79.7%", d.department, "2.95cqw", "max-width:38%")}
      <div class="sig" style="left:28.5%;top:88.0%;width:12.5%;height:7.5%">${d.signature ? `<img src="${esc(d.signature)}" alt="">` : ""}</div>
      ${field("60.0%", "91.3%", d.issuedDate ?? "", "2.55cqw", "letter-spacing:0.06em")}
      ${field("87.3%", "91.2%", d.bloodGroup ?? "", "2.95cqw", "letter-spacing:0.06em")}
      <div class="photo" style="left:69.8%;top:34.1%;width:19.8%;height:45.4%">${d.photo ? `<img src="${esc(d.photo)}" alt="">` : `<span>PHOTO</span>`}</div>
    </div>`;
}

export function cardBackHtml(qr) {
  return `
    <div class="card card-back">
      <img class="bg" src="/idcard/templates/back-template.jpeg" alt="">
      <div class="qr-box" style="left:71.1%;top:54.5%;width:21.0%;height:37.0%">
        ${qr ? `<img src="${esc(qr)}" alt="Verification QR code">` : `<span>QR code issued on approval</span>`}
      </div>
    </div>`;
}

export function printCardSheet(data, qr, layout = "cr80") {
  let area = document.getElementById("print-area");
  if (!area) {
    area = document.createElement("div");
    area.id = "print-area";
    area.setAttribute("aria-hidden", "true");
    document.body.append(area);
  }
  if (layout === "a4") {
    const fronts = Array.from({ length: 4 }, () => `<div class="a4-cell">${cardFrontHtml(data)}</div>`).join("");
    const backs = Array.from({ length: 4 }, () => `<div class="a4-cell">${cardBackHtml(qr)}</div>`).join("");
    area.innerHTML = `<section class="a4-sheet">${fronts}</section><section class="a4-sheet">${backs}</section>`;
  } else {
    area.innerHTML = `<div class="print-page">${cardFrontHtml(data)}</div><div class="print-page">${cardBackHtml(qr)}</div>`;
  }

  const pageRule = document.createElement("style");
  pageRule.id = "print-page-rule";
  pageRule.textContent =
    layout === "a4" ? "@page { size: A4; margin: 0; }" : "@page { size: 85.6mm 53.98mm; margin: 0; }";
  document.head.append(pageRule);
  document.body.classList.add("printing", layout === "a4" ? "print-a4" : "print-cr80");

  window.addEventListener(
    "afterprint",
    () => {
      document.body.classList.remove("printing", "print-a4", "print-cr80");
      pageRule.remove();
      area.innerHTML = "";
    },
    { once: true },
  );
  window.print();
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

// Text replacements for "Registry" / "Office of the Registrar" -> "ID Card Unit"
export function replaceRegistry(text) {
  return text
    .replace(/Office of the Registrar/gi, "ID Card Unit")
    .replace(/Registry/gi, "ID Card Unit");
}
