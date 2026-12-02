// lib/firebase.js — lazily initialises firebase-admin from a service-account env var.
const admin = require("firebase-admin");

let app;

function getAdmin() {
  if (app) return admin;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT env var is not set.");
  }

  let serviceAccount;
  try {
    // Accept either raw JSON or base64-encoded JSON.
    const text = raw.trim().startsWith("{")
      ? raw
      : Buffer.from(raw, "base64").toString("utf8");
    serviceAccount = JSON.parse(text);
  } catch (err) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT is not valid JSON or base64 JSON.");
  }

  const databaseURL =
    process.env.FIREBASE_DATABASE_URL ||
    "https://cruprosite-default-rtdb.firebaseio.com";

  app = admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL,
  });

  return admin;
}

module.exports = { getAdmin };
