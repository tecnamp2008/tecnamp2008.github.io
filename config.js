// Paste your own Firebase web app settings between the braces (Firebase console > Project settings > Your apps).
// These values only identify your project and are meant to be in web pages.
// Your data is protected by Google sign-in and the Firestore security rules.
window.FIREBASE_CONFIG = {
  apiKey: "PASTE_HERE",
  authDomain: "PASTE_HERE",
  projectId: "PASTE_HERE",
  appId: "PASTE_HERE"
};

// Optional: reading entries from photos of a paper logbook (setup guide, Part 8).
// Leave PASTE_HERE to keep it switched off.
window.PHOTO_READING = {
  recaptchaSiteKey: "PASTE_HERE",
  model: "gemini-4-hydrogen"
};
