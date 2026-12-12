// Paste your own Firebase web app settings between the braces (Firebase console > Project settings > Your apps).
// These values only identify your project and are meant to be in web pages.
// Your data is protected by sign-in and the Firestore security rules.
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCePA1So0k7XhTD5oG_98fjSCtcYff26ho",
  authDomain: "logbook-5b717.firebaseapp.com",
  projectId: "logbook-5b717",
  appId: "1:1047414197471:web:061d93e6238d10e6b4ed6a"
};

// Optional: reading entries from photos of a paper logbook (setup guide, Part 8).
// Leave PASTE_HERE to keep it switched off.
window.PHOTO_READING = {
  recaptchaSiteKey: "6LcHlzcuAAAAAJppzoKlgEx3JD4JvNj_JgKqbtlm",
  model: "gemini-4-hydrogen"
};

// Paddle (Pro plan checkout). The client-side token is safe to publish - it cannot
// move money or read your account, only open a checkout. sandbox:true uses Paddle's
// free test environment (no real cards, no payout). Flip to false, and swap the token
// and priceId for the live ones, once the Paddle account is verified and ready to charge.
window.PADDLE_CONFIG = {
  sandbox: false,
  clientToken: "live_3dfd0ec03d398e48dce4daac70c",
  priceId: "pri_01m9m90mpjajes1qqnvsxghnnp"
};
