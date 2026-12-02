import { auth, isAdminUser } from "/idcard/js/common.js";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
  sendPasswordResetEmail,
} from "https://www.gstatic.com/firebasejs/11.7.1/firebase-auth.js";

// Base URL of the serverless API that sends OTP emails via Resend.
const API_BASE = "https://crupro-mail.vercel.app";

const loadingScreen = document.getElementById("loading-screen");
// True while a sign-in/sign-up is running, so the auth listener does not redirect mid-request.
let authBusy = false;
const authPanel = document.getElementById("auth-panel");

const AUTH_MESSAGES = {
  "auth/invalid-credential": "Invalid email or password.",
  "auth/wrong-password": "Invalid email or password.",
  "auth/user-not-found": "Invalid email or password.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/email-already-in-use": "An account with this email already exists. Please sign in.",
  "auth/weak-password": "Password must be at least 8 characters, with a letter and a number.",
  "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
  "auth/network-request-failed": "Network error. Please try again.",
};

function show(message, tone = "error") {
  const el = document.getElementById("notice");
  el.hidden = false;
  el.className = `notice ${tone}`;
  el.textContent = message;
}

function clearNotice() {
  const el = document.getElementById("notice");
  el.hidden = true;
  el.textContent = "";
}

function errorText(error) {
  return AUTH_MESSAGES[error?.code] ?? "Something went wrong. Please try again.";
}

function setBusy(form, busy) {
  form.querySelectorAll("button, input").forEach((el) => (el.disabled = busy));
}

function selectTab(name) {
  document.querySelectorAll(".tab").forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === name));
  document.querySelectorAll("[data-tab-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.tabPanel !== name;
  });
  clearNotice();
}

document.querySelectorAll("[data-tab]").forEach((el) =>
  el.addEventListener("click", (event) => {
    event.preventDefault();
    selectTab(el.dataset.tab);
  }),
);

function passwordIsStrong(password) {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

function markSession(active) {
  try {
    if (active) localStorage.setItem("idcard_session", "true");
    else localStorage.removeItem("idcard_session");
  } catch (_) {}
}

function showAuthForms() {
  document.documentElement.classList.remove("resuming-session");
  loadingScreen.hidden = true;
  authPanel.hidden = false;
}

document.getElementById("form-login").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const { email, password } = Object.fromEntries(new FormData(form));
  setBusy(form, true);
  authBusy = true;
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    markSession(true);
    window.location.href = isAdminUser(credential.user) ? "/idcard/admin/" : "/idcard/dashboard/";
  } catch (error) {
    authBusy = false;
    show(errorText(error));
    setBusy(form, false);
  }
});

document.getElementById("form-signup").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const { fullName, email, password, confirmPassword } = Object.fromEntries(new FormData(form));
  if (fullName.trim().length < 3) return show("Full name must be at least 3 characters.");
  if (!passwordIsStrong(password)) return show(AUTH_MESSAGES["auth/weak-password"]);
  if (password !== confirmPassword) return show("Passwords do not match.");
  setBusy(form, true);
  authBusy = true;
  try {
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(credential.user, { displayName: fullName.trim() });
    markSession(true);
    window.location.href = "/idcard/dashboard/";
  } catch (error) {
    authBusy = false;
    show(errorText(error));
    setBusy(form, false);
  }
});

// ============ Password reset by one-time code (Resend via serverless API) ============
let resetEmail = "";

async function postJson(path, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let data = {};
  try {
    data = await response.json();
  } catch (_) {}
  return { ok: response.ok, status: response.status, data };
}

// Thrown when the mail API cannot be reached at all (not deployed yet, or offline).
class ApiUnavailable extends Error {}

async function requestCode(email) {
  let result;
  try {
    result = await postJson("/api/request-otp", { email });
  } catch (_) {
    throw new ApiUnavailable();
  }
  if (result.status === 404 || result.status >= 500) throw new ApiUnavailable();
  const { ok, data } = result;
  if (!ok && data?.error === "rate_limited") {
    throw new Error("Too many code requests. Please wait a few minutes and try again.");
  }
  if (!ok && data?.error) throw new Error(data.message || "Could not send the code. Please try again.");
  if (!ok) throw new Error("Could not send the code. Please try again.");
}

document.getElementById("form-forgot").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const { email } = Object.fromEntries(new FormData(form));
  const trimmed = email.trim().toLowerCase();
  setBusy(form, true);
  try {
    await requestCode(trimmed);
    resetEmail = trimmed;
    document.getElementById("otp-email-label").textContent = trimmed;
    selectTab("otp");
    show("If an account exists for that email, a 6-digit code is on its way. Check your inbox and spam folder.", "ok");
    form.reset();
  } catch (error) {
    if (error instanceof ApiUnavailable) {
      // Fallback: Firebase's built-in reset link, so staff are never locked out.
      try {
        await sendPasswordResetEmail(auth, trimmed);
      } catch (_) {}
      show("If an account exists for that email, a password reset link is on its way. Check your inbox.", "ok");
      form.reset();
    } else {
      show(error.message);
    }
  } finally {
    setBusy(form, false);
  }
});

document.getElementById("resend-otp").addEventListener("click", async (event) => {
  event.preventDefault();
  if (!resetEmail) return selectTab("forgot");
  try {
    await requestCode(resetEmail);
    show("A new code has been sent.", "ok");
  } catch (error) {
    show(error.message || "Could not send the code. Please try again.");
  }
});

document.getElementById("form-otp").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const { code, password, confirmPassword } = Object.fromEntries(new FormData(form));
  if (!/^\d{6}$/.test(code.trim())) return show("Enter the 6-digit code from your email.");
  if (!passwordIsStrong(password)) return show(AUTH_MESSAGES["auth/weak-password"]);
  if (password !== confirmPassword) return show("Passwords do not match.");
  if (!resetEmail) return selectTab("forgot");

  setBusy(form, true);
  try {
    const { ok, data } = await postJson("/api/verify-otp", {
      email: resetEmail,
      code: code.trim(),
      password,
    });
    if (!ok) {
      const messages = {
        invalid_code: "That code is not correct. Check the email and try again.",
        expired: "That code has expired. Request a new one.",
        too_many_attempts: "Too many incorrect attempts. Request a new code.",
        no_request: "No active code for this email. Request a new one.",
      };
      throw new Error(messages[data?.error] ?? data?.message ?? "Could not reset your password. Please try again.");
    }
    form.reset();
    selectTab("login");
    show("Password reset. You can now sign in with your new password.", "ok");
  } catch (error) {
    show(error.message);
  } finally {
    setBusy(form, false);
  }
});

// ============ Auth state ============
// Staff only. Admins sign in at /idcard/admin.
onAuthStateChanged(auth, (user) => {
  if (user) {
    if (authBusy) return; // the form handler is redirecting itself
    markSession(true);
    window.location.replace(isAdminUser(user) ? "/idcard/admin/" : "/idcard/dashboard/");
    return;
  }
  markSession(false);
  showAuthForms();
});

// Safety net: never leave the visitor staring at a spinner.
setTimeout(() => {
  if (!auth.currentUser) showAuthForms();
}, 2500);

const requested = new URLSearchParams(window.location.search).get("tab");
if (requested && requested !== "otp" && document.querySelector(`[data-tab-panel="${requested}"]`)) {
  selectTab(requested);
}
