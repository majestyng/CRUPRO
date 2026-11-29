import {
  auth,
  isAdminUser,
  signOut,
} from "/idcard/js/common.js";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/11.7.1/firebase-auth.js";

const notice = document.getElementById("notice");
const loadingScreen = document.getElementById("loading-screen");
const appElement = document.getElementById("app");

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

// Show loading screen while checking auth state
function showLoadingScreen() {
  loadingScreen.hidden = false;
  appElement.hidden = true;
}

function hideLoadingScreen() {
  loadingScreen.hidden = true;
  appElement.hidden = false;
}

document.getElementById("form-login").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const { email, password } = Object.fromEntries(new FormData(form));
  setBusy(form, true);
  try {
    await signInWithEmailAndPassword(auth, email.trim(), password);
    window.location.href = "/idcard/dashboard/";
  } catch (error) {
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
  try {
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(credential.user, { displayName: fullName.trim() });
    window.location.href = "/idcard/dashboard/";
  } catch (error) {
    show(errorText(error));
    setBusy(form, false);
  }
});

document.getElementById("form-admin").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const { email, password } = Object.fromEntries(new FormData(form));
  setBusy(form, true);
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (!isAdminUser(credential.user)) {
      await signOut(auth);
      show(`403 Forbidden: this email is not an authorised ID Card Unit Admin.`);
      setBusy(form, false);
      return;
    }
    window.location.href = "/idcard/admin/";
  } catch (error) {
    show(errorText(error));
    setBusy(form, false);
  }
});

document.getElementById("form-forgot").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const { email } = Object.fromEntries(new FormData(form));
  setBusy(form, true);
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (error) {
    if (error?.code === "auth/network-request-failed" || error?.code === "auth/too-many-requests") {
      show(errorText(error));
      setBusy(form, false);
      return;
    }
  }
  show("If an account exists for that email, a reset link is on its way. Check your inbox.", "ok");
  setBusy(form, false);
  form.reset();
});

// Show loading screen initially, hide after auth state check
let firstCheck = true;
onAuthStateChanged(auth, (user) => {
  if (firstCheck && user) {
    // User is already signed in - hide loading screen and redirect
    hideLoadingScreen();
    window.location.replace(isAdminUser(user) ? "/idcard/admin/" : "/idcard/dashboard/");
  } else if (firstCheck) {
    // No user yet - still hide loading after check
    hideLoadingScreen();
  }
  firstCheck = false;
});

// Also handle navigation with tab parameter
const requested = new URLSearchParams(window.location.search).get("tab");
if (requested && document.querySelector(`[data-tab-panel="${requested}"]`)) {
  selectTab(requested);
}

// Initially hide app content, show loading screen
document.addEventListener("DOMContentLoaded", () => {
  loadingScreen.hidden = false;
  appElement.hidden = true;
});
