/* Connects the logbook to your own Firebase project: accounts (email and password, or Google) and the Firestore database.
   It gives the app the same services (db, user, downloads, sample) that it uses on claude.ai. */
(function () {
  "use strict";
  const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";

  /* lets the site be installed as an app on Windows, Android and iPhone */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  const style = document.createElement("style");
  style.textContent = `
#gate{position:fixed;inset:0;z-index:100;overflow:auto;background:#0b1433;color:#fff;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#gate .photos{position:fixed;inset:0}
#gate .photos img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 2.2s ease}
#gate .photos img.on{opacity:1}
#gate .photos img:nth-child(2){object-position:50% 55%}#gate .photos img:nth-child(3){object-position:58% 58%}#gate .photos img:nth-child(4){object-position:40% 60%}
@media (prefers-reduced-motion:reduce){#gate .photos img{transition:none}}
#gate .photos img:nth-child(1){object-position:62% 63%}
#gate .photos::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#08102acc 0%,#08102a88 34%,#08102a00 62%),linear-gradient(0deg,#08102a99,#08102a00 30%)}
#gate .wrap{position:relative;min-height:100%;box-sizing:border-box;display:flex;align-items:center;padding:28px 6vw 64px}
#gate .credit{position:absolute;left:0;right:0;bottom:16px;margin:0;text-align:center;font-size:13px;letter-spacing:.08em;color:#e6dcc0;text-shadow:0 1px 4px #000c}
#gate .card{width:100%;max-width:420px;padding:28px 28px 24px;border-radius:16px;background:#0b1230b8;border:1px solid #ffffff2e;box-shadow:0 20px 50px #0009;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
#gate h2{margin:0 0 4px;color:#d9bd78;text-transform:uppercase;letter-spacing:.16em;font-size:28px;line-height:1.15;font-weight:600}
#gate .sub{margin:0 0 16px;color:#c9d1f2;font-size:15px}
#gate p{overflow-wrap:anywhere}
#gate .tabs{display:flex;gap:4px;margin:0 0 14px;background:#ffffff14;border-radius:10px;padding:4px}
#gate .tabs button{flex:1;padding:8px;border:0;border-radius:7px;background:none;color:#c9d1f2;font:600 15px inherit;cursor:pointer}
#gate .tabs button[aria-selected=true]{background:#fff;color:#101c3d}
#gate label{display:block;font-size:13px;color:#c9d1f2;margin:10px 0 3px}
#gate input{width:100%;box-sizing:border-box;font:16px inherit;padding:10px 12px;border-radius:8px;border:1px solid #ffffff40;background:#ffffff14;color:#fff}
#gate input:focus{outline:2px solid #d9bd78;outline-offset:1px}
#gate .go{width:100%;margin-top:16px;padding:12px;font:600 16px inherit;border:0;border-radius:8px;background:#d9bd78;color:#101c3d;cursor:pointer}
#gate .go:disabled{opacity:.6;cursor:default}
#gate .alt{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:10px;padding:11px;font:600 15px inherit;border:0;border-radius:8px;background:#fff;color:#101c3d;cursor:pointer}
#gate .or{display:flex;align-items:center;gap:10px;margin:16px 0 0;color:#a9b3db;font-size:13px}
#gate .or::before,#gate .or::after{content:"";flex:1;height:1px;background:#ffffff30}
#gate .link{background:none;border:0;padding:0;color:#d9bd78;font:14px inherit;text-decoration:underline;cursor:pointer}
#gate .msg{margin:12px 0 0;font-size:14px;color:#ffd0c8}
#gate .msg.ok{color:#a8ecc9}
#gate .row{display:flex;justify-content:space-between;align-items:center;margin-top:10px}
#gate .small{font-size:13px;color:#a9b3db;margin:12px 0 0}
#gate [hidden]{display:none!important}
@media (max-aspect-ratio:1/1){#gate .photos{position:absolute;inset:0 0 auto 0;height:50vh}#gate .photos img:nth-child(1){object-position:42% 64%}#gate .photos::after{background:linear-gradient(180deg,#0b143300 55%,#0b1433 100%)}#gate .wrap{align-items:flex-start;justify-content:center;padding:40vh 16px 24px}#gate .card{background:#0b1230e6}}
/* logbook page: light mode uses the cloud photo, dark mode the sunset photo */
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:url(hero-3.jpg) 50% 30%/cover no-repeat;opacity:.16;filter:saturate(.85)}
.cover{position:relative;background:linear-gradient(90deg,#0d1838f2 0%,#0d1838d1 38%,#0d183873 70%,#0d183852 100%),linear-gradient(0deg,#0d1838 0,#0d183800 45%),url(hero-3.jpg) 50% 34%/cover no-repeat;box-shadow:0 8px 30px #0d183840}
:root[data-theme=dark] body::before{background-image:url(hero-1.jpg);background-position:60% 62%;opacity:.16}
:root[data-theme=dark] .cover{background-image:linear-gradient(90deg,#0d1838f5 0%,#0d1838d9 38%,#0d183873 70%,#0d183859 100%),linear-gradient(0deg,#0d1838 0,#0d183800 45%),url(hero-1.jpg);background-position:0 0,0 0,60% 62%}
@media (prefers-color-scheme:dark){
:root:not([data-theme=light]) body::before{background-image:url(hero-1.jpg);background-position:60% 62%}
:root:not([data-theme=light]) .cover{background-image:linear-gradient(90deg,#0d1838f5 0%,#0d1838d9 38%,#0d183873 70%,#0d183859 100%),linear-gradient(0deg,#0d1838 0,#0d183800 45%),url(hero-1.jpg);background-position:0 0,0 0,60% 62%}}
.strip{background:#ffffff1f!important;border-radius:10px;overflow:hidden;border:1px solid #ffffff2e!important}
.strip div{background:#0b1230a8!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.strip b{text-shadow:0 1px 6px #0008}
#account{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;max-width:1840px;margin:0 auto;padding:8px 16px 0;font-size:13px;color:#c9d1f2}
#account button{font-size:13px;padding:4px 10px;background:none;color:#fff;border-color:#ffffff55}`;
  document.head.appendChild(style);

  const G_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.2 5.6c4.2-3.9 7.1-9.6 7.1-16.9z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.6-4.1-13.5-9.7l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>';
  const gate = document.createElement("div");
  gate.id = "gate";
  gate.innerHTML = `
<div class="photos" aria-hidden="true"><img src="hero-1.jpg" alt="" class="on"><img alt="" data-src="hero-3.jpg"><img alt="" data-src="hero-2.jpg"><img alt="" data-src="hero-4.jpg"></div>
<div class="wrap"><div class="card">
  <h2>Pilot Logbook</h2>
  <p class="sub">Your EASA logbook in the cloud.</p>
  <p id="gateText" class="msg" role="status" hidden></p>
  <div id="gateForms" hidden>
    <div class="tabs" role="tablist"><button type="button" role="tab" id="tabIn" aria-selected="true">Sign in</button><button type="button" role="tab" id="tabUp" aria-selected="false">Create account</button></div>
    <form id="formIn" novalidate>
      <label for="inEmail">Email address</label><input id="inEmail" type="email" autocomplete="email" required>
      <label for="inPass">Password</label><input id="inPass" type="password" autocomplete="current-password" required>
      <div class="row"><span></span><button type="button" class="link" id="forgotLink">Forgot password?</button></div>
      <button class="go" type="submit">Sign in</button>
    </form>
    <form id="formUp" novalidate hidden>
      <label for="upName">Full name</label><input id="upName" autocomplete="name" maxlength="80" required>
      <label for="upLic">Licence number <span style="opacity:.7">(optional)</span></label><input id="upLic" maxlength="40">
      <label for="upEmail">Email address</label><input id="upEmail" type="email" autocomplete="email" required>
      <label for="upPass">Choose a password</label><input id="upPass" type="password" autocomplete="new-password" minlength="8" required>
      <label for="upPass2">Type the password again</label><input id="upPass2" type="password" autocomplete="new-password" required>
      <button class="go" type="submit">Create account</button>
      <p class="small">We will send an email to confirm your address.</p>
    </form>
    <form id="formReset" novalidate hidden>
      <p class="small" style="margin-top:0">Enter your email address. We will send you a link to choose a new password.</p>
      <label for="resetEmail">Email address</label><input id="resetEmail" type="email" autocomplete="email" required>
      <button class="go" type="submit">Send reset link</button>
      <div class="row"><button type="button" class="link" id="backLink">Back to sign in</button><span></span></div>
    </form>
    <div id="googleBox"><div class="or">or</div><button type="button" class="alt" id="googleBtn">${G_ICON}<span>Continue with Google</span></button></div>
    <p id="formMsg" class="msg" role="alert" hidden></p>
  </div>
  <div id="verifyBox" hidden>
    <p>We sent a confirmation link to <b id="verifyEmail"></b>. Open the email and click the link, then come back here.</p>
    <p class="small">Can't find it? Look in your spam folder.</p>
    <button type="button" class="go" id="verifyDone">I have confirmed my email</button>
    <div class="row"><button type="button" class="link" id="verifyResend">Send the email again</button><button type="button" class="link" id="verifyOut">Use another account</button></div>
    <p id="verifyMsg" class="msg" role="alert" hidden></p>
  </div>
  <button type="button" class="go" id="gateButton" hidden></button>
</div><p class="credit">Created by Nahin Sarker</p></div>`;
  document.body.appendChild(gate);
  const $g = id => gate.querySelector("#" + id);
  /* the other photos load after the page, then fade in turn every 7 seconds while the sign-in screen shows */
  addEventListener("load", () => {
    const pics = [...gate.querySelectorAll(".photos img")];
    pics.forEach(p => { if (p.dataset.src) p.src = p.dataset.src; });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let n = 0;
    setInterval(() => {
      if (gate.hidden || document.hidden) return;
      const next = (n + 1) % pics.length;
      if (!pics[next].complete || !pics[next].naturalWidth) return;
      pics[n].classList.remove("on"); pics[next].classList.add("on"); n = next;
    }, 7000);
  });
  const text = $g("gateText"), button = $g("gateButton");

  function screen(which) {
    gate.hidden = false;
    $g("gateForms").hidden = which !== "forms";
    $g("verifyBox").hidden = which !== "verify";
  }
  function show(message, label, action) {
    screen("message");
    text.hidden = !message;
    text.textContent = message || "";
    button.hidden = !label;
    button.textContent = label || "";
    button.onclick = action || null;
  }
  function say(box, message, good) {
    const el = $g(box);
    el.hidden = !message;
    el.textContent = message || "";
    el.classList.toggle("ok", !!good);
  }

  let ready;
  const session = new Promise(resolve => { ready = resolve; });

  function authProblem(error) {
    const code = (error && error.code) || "";
    const known = {
      "auth/popup-closed-by-user": "", "auth/cancelled-popup-request": "",
      "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site, then try again.",
      "auth/unauthorized-domain": "Firebase does not trust this address yet. In the Firebase console, open Authentication, then Settings, then Authorized domains, and add " + location.hostname + ".",
      "auth/operation-not-allowed": "This way of signing in is switched off. In the Firebase console, open Authentication, then Sign-in method, and enable Email/Password and Google.",
      "auth/email-already-in-use": "An account with this email address already exists. Sign in instead, or use Forgot password.",
      "auth/invalid-email": "That email address does not look right.",
      "auth/missing-email": "Enter your email address.",
      "auth/weak-password": "Choose a longer password, at least 8 characters.",
      "auth/missing-password": "Enter your password.",
      "auth/invalid-credential": "The email address or password is wrong.",
      "auth/invalid-login-credentials": "The email address or password is wrong.",
      "auth/wrong-password": "The email address or password is wrong.",
      "auth/user-not-found": "The email address or password is wrong.",
      "auth/user-disabled": "This account has been switched off.",
      "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
      "auth/network-request-failed": "No connection. Check your internet and try again."
    };
    return code in known ? known[code] : "That did not work (" + (code || "unknown error") + "). Try again.";
  }
  const usesPassword = user => (user.providerData || []).some(p => p && p.providerId === "password");

  async function boot() {
    const config = window.FIREBASE_CONFIG;
    if (!config || ["apiKey", "authDomain", "projectId", "appId"].some(k => !config[k] || config[k] === "PASTE_HERE")) {
      show("This site is not connected to your cloud yet. Paste your Firebase settings into config.js, then reload.");
      return;
    }
    let A, U, F;
    try {
      [A, U, F] = await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map(name => import(SDK + name)));
    } catch (error) {
      show("The cloud library could not be loaded. Check your connection.", "Try again", () => location.reload());
      return;
    }
    let auth, store, app;
    try {
      app = A.initializeApp(config);
      auth = U.getAuth(app);
      store = F.getFirestore(app);
    } catch (error) {
      show("The settings in config.js were not accepted. Copy them again from the Firebase console.");
      return;
    }
    const reader = await photoReader(app);
    const provider = new U.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    /* --- the forms --- */
    const forms = { formIn: "tabIn", formUp: "tabUp", formReset: null };
    function form(name) {
      Object.keys(forms).forEach(f => { $g(f).hidden = f !== name; });
      $g("tabIn").setAttribute("aria-selected", name === "formIn");
      $g("tabUp").setAttribute("aria-selected", name === "formUp");
      gate.querySelector(".tabs").hidden = name === "formReset";
      $g("googleBox").hidden = name === "formReset";
      say("formMsg", "");
    }
    function openForms(message, good) { screen("forms"); text.hidden = true; button.hidden = true; if (message !== undefined) say("formMsg", message, good); }
    $g("tabIn").onclick = () => form("formIn");
    $g("tabUp").onclick = () => form("formUp");
    $g("forgotLink").onclick = () => { $g("resetEmail").value = $g("inEmail").value; form("formReset"); $g("resetEmail").focus(); };
    $g("backLink").onclick = () => form("formIn");
    async function busy(formEl, job) {
      const go = formEl.querySelector(".go");
      go.disabled = true;
      say("formMsg", "");
      try { await job(); } catch (error) { const m = authProblem(error); if (m) say("formMsg", m); } finally { go.disabled = false; }
    }
    $g("formIn").onsubmit = ev => {
      ev.preventDefault();
      const email = $g("inEmail").value.trim(), pass = $g("inPass").value;
      if (!email || !pass) { say("formMsg", "Enter your email address and password."); return; }
      busy($g("formIn"), () => U.signInWithEmailAndPassword(auth, email, pass));
    };
    $g("formUp").onsubmit = ev => {
      ev.preventDefault();
      const name = $g("upName").value.trim().slice(0, 80), lic = $g("upLic").value.trim().slice(0, 40), email = $g("upEmail").value.trim(), pass = $g("upPass").value;
      if (!name) { say("formMsg", "Enter your full name."); return; }
      if (!email) { say("formMsg", "Enter your email address."); return; }
      if (pass.length < 8) { say("formMsg", "Choose a password of at least 8 characters."); return; }
      if (pass !== $g("upPass2").value) { say("formMsg", "The two passwords are not the same."); return; }
      busy($g("formUp"), async () => {
        creating = { name, lic };
        try {
          const cred = await U.createUserWithEmailAndPassword(auth, email, pass);
          await U.updateProfile(cred.user, { displayName: name }).catch(() => {});
          /* the profile may be written before the email is confirmed (see the database rules), so the name is ready on first visit */
          await F.setDoc(F.doc(store, "data/users/" + cred.user.uid, "profile"), { name, lic, addr: "", opening: {} }).catch(() => {});
          await U.sendEmailVerification(cred.user, { url: location.href.split("#")[0] }).catch(() => {});
          waitForEmail(cred.user);
        } finally { creating = null; }
      });
    };
    $g("formReset").onsubmit = ev => {
      ev.preventDefault();
      const email = $g("resetEmail").value.trim();
      if (!email) { say("formMsg", "Enter your email address."); return; }
      busy($g("formReset"), async () => {
        await U.sendPasswordResetEmail(auth, email, { url: location.href.split("#")[0] });
        form("formIn");
        $g("inEmail").value = email;
        say("formMsg", "If an account uses " + email + ", a link to choose a new password is on its way. Look in your spam folder too.", true);
      });
    };
    $g("googleBtn").onclick = () => {
      say("formMsg", "");
      U.signInWithPopup(auth, provider).catch(error => { const m = authProblem(error); if (m) say("formMsg", m); });
    };

    /* --- confirming the email address --- */
    let creating = null;
    function waitForEmail(user) {
      screen("verify");
      text.hidden = true; button.hidden = true;
      $g("verifyEmail").textContent = user.email || "";
      say("verifyMsg", "");
    }
    $g("verifyDone").onclick = async () => {
      const user = auth.currentUser;
      if (!user) { openForms(""); return; }
      $g("verifyDone").disabled = true;
      try {
        await U.reload(user);
        if (!auth.currentUser.emailVerified) { say("verifyMsg", "Your email address is not confirmed yet. Click the link in the email first."); return; }
        await auth.currentUser.getIdToken(true);
        enter(auth.currentUser);
      } catch (error) { say("verifyMsg", authProblem(error)); }
      finally { $g("verifyDone").disabled = false; }
    };
    $g("verifyResend").onclick = async () => {
      try { await U.sendEmailVerification(auth.currentUser, { url: location.href.split("#")[0] }); say("verifyMsg", "Sent again. It can take a few minutes.", true); }
      catch (error) { say("verifyMsg", authProblem(error)); }
    };
    $g("verifyOut").onclick = () => U.signOut(auth);

    /* --- signed in --- */
    let signedIn = null;
    function enter(user) {
      if (signedIn) return;
      signedIn = user.uid;
      gate.hidden = true;
      const bar = document.createElement("div");
      bar.id = "account";
      const who = document.createElement("span");
      who.textContent = "Signed in as " + (user.email || "your account");
      const out = document.createElement("button");
      out.type = "button";
      out.textContent = "Sign out";
      out.onclick = () => U.signOut(auth);
      bar.append(who, out);
      document.querySelector(".cover").prepend(bar);
      ready({ uid: user.uid, store, F, reader });
    }
    U.onAuthStateChanged(auth, user => {
      if (signedIn) {
        /* signing out or switching account starts the page afresh, so no entries stay on screen */
        if (!user || user.uid !== signedIn) location.reload();
        return;
      }
      if (!user) { if ($g("gateForms").hidden) { openForms(); form("formIn"); } return; }
      if (creating) return;
      if (usesPassword(user) && !user.emailVerified) { waitForEmail(user); return; }
      enter(user);
    });
  }

  /* Optional photo reading with Gemini through Firebase AI Logic (free tier). Off unless config.js has a reCAPTCHA site key. */
  async function photoReader(app) {
    const pr = window.PHOTO_READING;
    if (!pr || !pr.recaptchaSiteKey || pr.recaptchaSiteKey === "PASTE_HERE") return null;
    try {
      const [C, AI] = await Promise.all([import(SDK + "firebase-app-check.js"), import(SDK + "firebase-ai.js")]);
      /* Google now issues reCAPTCHA keys through Fraud Defense (reCAPTCHA Enterprise); "v3" keeps older classic keys working */
      const Provider = pr.provider === "v3" ? C.ReCaptchaV3Provider : C.ReCaptchaEnterpriseProvider;
      C.initializeAppCheck(app, { provider: new Provider(pr.recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
      const ai = AI.getAI(app, { backend: new AI.GoogleAIBackend() });
      const model = AI.getGenerativeModel(ai, { model: pr.model || "gemini-4-hydrogen", generationConfig: { responseMimeType: "application/json", temperature: 0 } });
      const part = blob => new Promise((ok, fail) => {
        const r = new FileReader();
        r.onload = () => ok({ inlineData: { data: String(r.result).split(",")[1], mimeType: blob.type || "image/jpeg" } });
        r.onerror = fail;
        r.readAsDataURL(blob);
      });
      const problem = error => {
        const m = String((error && (error.message || error.code)) || "");
        if (/429|quota|RESOURCE_EXHAUSTED|rate/i.test(m)) return { code: "rate_limited", message: m };
        if (/app.?check|recaptcha/i.test(m)) return { code: "app_check", message: "This website could not pass App Check. Check the reCAPTCHA site key in config.js, and the secret key in Firebase App Check." };
        if (/403|PERMISSION_DENIED|not been used|disabled|api-not-enabled/i.test(m)) return { code: "off", message: "Photo reading is not switched on in Firebase. Open AI Logic in the Firebase console and press Get started." };
        if (/404|not found|model/i.test(m)) return { code: "model", message: "The reading model was not found. Check the model name in config.js." };
        return { code: "failed", message: m.slice(0, 200) };
      };
      const read = async (input, opts) => {
        const images = await Promise.all(((opts && opts.images) || []).map(part));
        if (navigator.onLine === false) throw { code: "failed", message: "You are offline." };
        try {
          const result = await model.generateContent([{ text: String(input) }, ...images]);
          return { text: result.response.text(), truncated: false };
        } catch (error) { throw problem(error); }
      };
      read.limits = async () => ({ images: true });
      return read;
    } catch (error) {
      return null;
    }
  }

  function database(s) {
    const F = s.F;
    const CODES = { "permission-denied": "permission_denied", "unauthenticated": "revoked", "resource-exhausted": "resource_exhausted", "invalid-argument": "invalid_argument" };
    const problem = error => ({ code: CODES[error && error.code] || "unavailable" });
    async function send(job) {
      /* without a connection Firestore would wait silently, so say so at once and keep the typing */
      if (navigator.onLine === false) throw { code: "unavailable" };
      try { return await job(); } catch (error) { throw problem(error); }
    }
    return {
      collection(path) {
        return {
          doc(id) {
            const ref = F.doc(s.store, path, id);
            return {
              get: () => send(async () => { const snap = await F.getDoc(ref); return { exists: snap.exists() }; }),
              set: data => send(() => F.setDoc(ref, data)),
              /* merge keeps the other entries in the same month; updateDoc would replace them all */
              update: data => send(() => F.setDoc(ref, data, { merge: true }))
            };
          },
          limit(count) {
            return {
              onSnapshot(next, fail) {
                return F.onSnapshot(
                  F.query(F.collection(s.store, path), F.limit(count)),
                  { includeMetadataChanges: true },
                  snap => next({ docs: snap.docs.map(d => ({ id: d.id, data: () => d.data() })), metadata: { fromCache: snap.metadata.fromCache } }),
                  error => fail(problem(error))
                );
              }
            };
          }
        };
      }
    };
  }

  const downloads = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(new Blob([data], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return { status: "saved" };
    }
  };

  window.claude = {
    async use(name) {
      const s = await session;
      if (name === "db") return database(s);
      if (name === "user") return { id: async () => s.uid };
      if (name === "sample") return s.reader;
      return name === "downloads" ? downloads : null;
    }
  };
  boot();
})();
/* Connects the logbook to your own Firebase project: accounts (email and password, or Google) and the Firestore database.
   It gives the app the same services (db, user, downloads, sample) that it uses on claude.ai. */
(function () {
  "use strict";
  const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";

  /* lets the site be installed as an app on Windows, Android and iPhone */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  const style = document.createElement("style");
  style.textContent = `
#gate{position:fixed;inset:0;z-index:100;overflow:auto;background:#0b1433;color:#fff;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#gate .photos{position:fixed;inset:0}
#gate .photos img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 2.2s ease}
#gate .photos img.on{opacity:1}
#gate .photos img:nth-child(2){object-position:50% 55%}#gate .photos img:nth-child(3){object-position:58% 58%}#gate .photos img:nth-child(4){object-position:40% 60%}
@media (prefers-reduced-motion:reduce){#gate .photos img{transition:none}}
#gate .photos img:nth-child(1){object-position:62% 63%}
#gate .photos::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#08102acc 0%,#08102a88 34%,#08102a00 62%),linear-gradient(0deg,#08102a99,#08102a00 30%)}
#gate .wrap{position:relative;min-height:100%;box-sizing:border-box;display:flex;align-items:center;padding:28px 6vw 64px}
#gate .credit{position:absolute;left:0;right:0;bottom:16px;margin:0;text-align:center;font-size:13px;letter-spacing:.08em;color:#e6dcc0;text-shadow:0 1px 4px #000c}
#gate .card{width:100%;max-width:420px;padding:28px 28px 24px;border-radius:16px;background:#0b1230b8;border:1px solid #ffffff2e;box-shadow:0 20px 50px #0009;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
#gate h2{margin:0 0 4px;color:#d9bd78;text-transform:uppercase;letter-spacing:.16em;font-size:28px;line-height:1.15;font-weight:600}
#gate .sub{margin:0 0 16px;color:#c9d1f2;font-size:15px}
#gate p{overflow-wrap:anywhere}
#gate .tabs{display:flex;gap:4px;margin:0 0 14px;background:#ffffff14;border-radius:10px;padding:4px}
#gate .tabs button{flex:1;padding:8px;border:0;border-radius:7px;background:none;color:#c9d1f2;font:600 15px inherit;cursor:pointer}
#gate .tabs button[aria-selected=true]{background:#fff;color:#101c3d}
#gate label{display:block;font-size:13px;color:#c9d1f2;margin:10px 0 3px}
#gate input{width:100%;box-sizing:border-box;font:16px inherit;padding:10px 12px;border-radius:8px;border:1px solid #ffffff40;background:#ffffff14;color:#fff}
#gate input:focus{outline:2px solid #d9bd78;outline-offset:1px}
#gate .go{width:100%;margin-top:16px;padding:12px;font:600 16px inherit;border:0;border-radius:8px;background:#d9bd78;color:#101c3d;cursor:pointer}
#gate .go:disabled{opacity:.6;cursor:default}
#gate .alt{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:10px;padding:11px;font:600 15px inherit;border:0;border-radius:8px;background:#fff;color:#101c3d;cursor:pointer}
#gate .or{display:flex;align-items:center;gap:10px;margin:16px 0 0;color:#a9b3db;font-size:13px}
#gate .or::before,#gate .or::after{content:"";flex:1;height:1px;background:#ffffff30}
#gate .link{background:none;border:0;padding:0;color:#d9bd78;font:14px inherit;text-decoration:underline;cursor:pointer}
#gate .msg{margin:12px 0 0;font-size:14px;color:#ffd0c8}
#gate .msg.ok{color:#a8ecc9}
#gate .row{display:flex;justify-content:space-between;align-items:center;margin-top:10px}
#gate .small{font-size:13px;color:#a9b3db;margin:12px 0 0}
#gate [hidden]{display:none!important}
@media (max-aspect-ratio:1/1){#gate .photos{position:absolute;inset:0 0 auto 0;height:50vh}#gate .photos img:nth-child(1){object-position:42% 64%}#gate .photos::after{background:linear-gradient(180deg,#0b143300 55%,#0b1433 100%)}#gate .wrap{align-items:flex-start;justify-content:center;padding:40vh 16px 24px}#gate .card{background:#0b1230e6}}
/* logbook page: light mode uses the cloud photo, dark mode the sunset photo */
body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:url(hero-3.jpg) 50% 30%/cover no-repeat;opacity:.16;filter:saturate(.85)}
.cover{position:relative;background:linear-gradient(90deg,#0d1838f2 0%,#0d1838d1 38%,#0d183873 70%,#0d183852 100%),linear-gradient(0deg,#0d1838 0,#0d183800 45%),url(hero-3.jpg) 50% 34%/cover no-repeat;box-shadow:0 8px 30px #0d183840}
:root[data-theme=dark] body::before{background-image:url(hero-1.jpg);background-position:60% 62%;opacity:.16}
:root[data-theme=dark] .cover{background-image:linear-gradient(90deg,#0d1838f5 0%,#0d1838d9 38%,#0d183873 70%,#0d183859 100%),linear-gradient(0deg,#0d1838 0,#0d183800 45%),url(hero-1.jpg);background-position:0 0,0 0,60% 62%}
@media (prefers-color-scheme:dark){
:root:not([data-theme=light]) body::before{background-image:url(hero-1.jpg);background-position:60% 62%}
:root:not([data-theme=light]) .cover{background-image:linear-gradient(90deg,#0d1838f5 0%,#0d1838d9 38%,#0d183873 70%,#0d183859 100%),linear-gradient(0deg,#0d1838 0,#0d183800 45%),url(hero-1.jpg);background-position:0 0,0 0,60% 62%}}
.strip{background:#ffffff1f!important;border-radius:10px;overflow:hidden;border:1px solid #ffffff2e!important}
.strip div{background:#0b1230a8!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.strip b{text-shadow:0 1px 6px #0008}
#account{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;max-width:1840px;margin:0 auto;padding:8px 16px 0;font-size:13px;color:#c9d1f2}
#account button{font-size:13px;padding:4px 10px;background:none;color:#fff;border-color:#ffffff55}`;
  document.head.appendChild(style);

  const G_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.2 5.6c4.2-3.9 7.1-9.6 7.1-16.9z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.6-4.1-13.5-9.7l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>';
  const gate = document.createElement("div");
  gate.id = "gate";
  gate.innerHTML = `
<div class="photos" aria-hidden="true"><img src="hero-1.jpg" alt="" class="on"><img alt="" data-src="hero-3.jpg"><img alt="" data-src="hero-2.jpg"><img alt="" data-src="hero-4.jpg"></div>
<div class="wrap"><div class="card">
  <h2>Pilot Logbook</h2>
  <p class="sub">Your EASA logbook in the cloud.</p>
  <p id="gateText" class="msg" role="status" hidden></p>
  <div id="gateForms" hidden>
    <div class="tabs" role="tablist"><button type="button" role="tab" id="tabIn" aria-selected="true">Sign in</button><button type="button" role="tab" id="tabUp" aria-selected="false">Create account</button></div>
    <form id="formIn" novalidate>
      <label for="inEmail">Email address</label><input id="inEmail" type="email" autocomplete="email" required>
      <label for="inPass">Password</label><input id="inPass" type="password" autocomplete="current-password" required>
      <div class="row"><span></span><button type="button" class="link" id="forgotLink">Forgot password?</button></div>
      <button class="go" type="submit">Sign in</button>
    </form>
    <form id="formUp" novalidate hidden>
      <label for="upName">Full name</label><input id="upName" autocomplete="name" maxlength="80" required>
      <label for="upLic">Licence number <span style="opacity:.7">(optional)</span></label><input id="upLic" maxlength="40">
      <label for="upEmail">Email address</label><input id="upEmail" type="email" autocomplete="email" required>
      <label for="upPass">Choose a password</label><input id="upPass" type="password" autocomplete="new-password" minlength="8" required>
      <label for="upPass2">Type the password again</label><input id="upPass2" type="password" autocomplete="new-password" required>
      <button class="go" type="submit">Create account</button>
      <p class="small">We will send an email to confirm your address.</p>
    </form>
    <form id="formReset" novalidate hidden>
      <p class="small" style="margin-top:0">Enter your email address. We will send you a link to choose a new password.</p>
      <label for="resetEmail">Email address</label><input id="resetEmail" type="email" autocomplete="email" required>
      <button class="go" type="submit">Send reset link</button>
      <div class="row"><button type="button" class="link" id="backLink">Back to sign in</button><span></span></div>
    </form>
    <div id="googleBox"><div class="or">or</div><button type="button" class="alt" id="googleBtn">${G_ICON}<span>Continue with Google</span></button></div>
    <p id="formMsg" class="msg" role="alert" hidden></p>
  </div>
  <div id="verifyBox" hidden>
    <p>We sent a confirmation link to <b id="verifyEmail"></b>. Open the email and click the link, then come back here.</p>
    <p class="small">Can't find it? Look in your spam folder.</p>
    <button type="button" class="go" id="verifyDone">I have confirmed my email</button>
    <div class="row"><button type="button" class="link" id="verifyResend">Send the email again</button><button type="button" class="link" id="verifyOut">Use another account</button></div>
    <p id="verifyMsg" class="msg" role="alert" hidden></p>
  </div>
  <button type="button" class="go" id="gateButton" hidden></button>
</div><p class="credit">Created by Nahin Sarker</p></div>`;
  document.body.appendChild(gate);
  const $g = id => gate.querySelector("#" + id);
  /* the other photos load after the page, then fade in turn every 7 seconds while the sign-in screen shows */
  addEventListener("load", () => {
    const pics = [...gate.querySelectorAll(".photos img")];
    pics.forEach(p => { if (p.dataset.src) p.src = p.dataset.src; });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let n = 0;
    setInterval(() => {
      if (gate.hidden || document.hidden) return;
      const next = (n + 1) % pics.length;
      if (!pics[next].complete || !pics[next].naturalWidth) return;
      pics[n].classList.remove("on"); pics[next].classList.add("on"); n = next;
    }, 7000);
  });
  const text = $g("gateText"), button = $g("gateButton");

  function screen(which) {
    gate.hidden = false;
    $g("gateForms").hidden = which !== "forms";
    $g("verifyBox").hidden = which !== "verify";
  }
  function show(message, label, action) {
    screen("message");
    text.hidden = !message;
    text.textContent = message || "";
    button.hidden = !label;
    button.textContent = label || "";
    button.onclick = action || null;
  }
  function say(box, message, good) {
    const el = $g(box);
    el.hidden = !message;
    el.textContent = message || "";
    el.classList.toggle("ok", !!good);
  }

  let ready;
  const session = new Promise(resolve => { ready = resolve; });

  function authProblem(error) {
    const code = (error && error.code) || "";
    const known = {
      "auth/popup-closed-by-user": "", "auth/cancelled-popup-request": "",
      "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site, then try again.",
      "auth/unauthorized-domain": "Firebase does not trust this address yet. In the Firebase console, open Authentication, then Settings, then Authorized domains, and add " + location.hostname + ".",
      "auth/operation-not-allowed": "This way of signing in is switched off. In the Firebase console, open Authentication, then Sign-in method, and enable Email/Password and Google.",
      "auth/email-already-in-use": "An account with this email address already exists. Sign in instead, or use Forgot password.",
      "auth/invalid-email": "That email address does not look right.",
      "auth/missing-email": "Enter your email address.",
      "auth/weak-password": "Choose a longer password, at least 8 characters.",
      "auth/missing-password": "Enter your password.",
      "auth/invalid-credential": "The email address or password is wrong.",
      "auth/invalid-login-credentials": "The email address or password is wrong.",
      "auth/wrong-password": "The email address or password is wrong.",
      "auth/user-not-found": "The email address or password is wrong.",
      "auth/user-disabled": "This account has been switched off.",
      "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
      "auth/network-request-failed": "No connection. Check your internet and try again."
    };
    return code in known ? known[code] : "That did not work (" + (code || "unknown error") + "). Try again.";
  }
  const usesPassword = user => (user.providerData || []).some(p => p && p.providerId === "password");

  async function boot() {
    const config = window.FIREBASE_CONFIG;
    if (!config || ["apiKey", "authDomain", "projectId", "appId"].some(k => !config[k] || config[k] === "PASTE_HERE")) {
      show("This site is not connected to your cloud yet. Paste your Firebase settings into config.js, then reload.");
      return;
    }
    let A, U, F;
    try {
      [A, U, F] = await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map(name => import(SDK + name)));
    } catch (error) {
      show("The cloud library could not be loaded. Check your connection.", "Try again", () => location.reload());
      return;
    }
    let auth, store, app;
    try {
      app = A.initializeApp(config);
      auth = U.getAuth(app);
      store = F.getFirestore(app);
    } catch (error) {
      show("The settings in config.js were not accepted. Copy them again from the Firebase console.");
      return;
    }
    const reader = await photoReader(app);
    const provider = new U.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    /* --- the forms --- */
    const forms = { formIn: "tabIn", formUp: "tabUp", formReset: null };
    function form(name) {
      Object.keys(forms).forEach(f => { $g(f).hidden = f !== name; });
      $g("tabIn").setAttribute("aria-selected", name === "formIn");
      $g("tabUp").setAttribute("aria-selected", name === "formUp");
      gate.querySelector(".tabs").hidden = name === "formReset";
      $g("googleBox").hidden = name === "formReset";
      say("formMsg", "");
    }
    function openForms(message, good) { screen("forms"); text.hidden = true; button.hidden = true; if (message !== undefined) say("formMsg", message, good); }
    $g("tabIn").onclick = () => form("formIn");
    $g("tabUp").onclick = () => form("formUp");
    $g("forgotLink").onclick = () => { $g("resetEmail").value = $g("inEmail").value; form("formReset"); $g("resetEmail").focus(); };
    $g("backLink").onclick = () => form("formIn");
    async function busy(formEl, job) {
      const go = formEl.querySelector(".go");
      go.disabled = true;
      say("formMsg", "");
      try { await job(); } catch (error) { const m = authProblem(error); if (m) say("formMsg", m); } finally { go.disabled = false; }
    }
    $g("formIn").onsubmit = ev => {
      ev.preventDefault();
      const email = $g("inEmail").value.trim(), pass = $g("inPass").value;
      if (!email || !pass) { say("formMsg", "Enter your email address and password."); return; }
      busy($g("formIn"), () => U.signInWithEmailAndPassword(auth, email, pass));
    };
    $g("formUp").onsubmit = ev => {
      ev.preventDefault();
      const name = $g("upName").value.trim().slice(0, 80), lic = $g("upLic").value.trim().slice(0, 40), email = $g("upEmail").value.trim(), pass = $g("upPass").value;
      if (!name) { say("formMsg", "Enter your full name."); return; }
      if (!email) { say("formMsg", "Enter your email address."); return; }
      if (pass.length < 8) { say("formMsg", "Choose a password of at least 8 characters."); return; }
      if (pass !== $g("upPass2").value) { say("formMsg", "The two passwords are not the same."); return; }
      busy($g("formUp"), async () => {
        creating = { name, lic };
        try {
          const cred = await U.createUserWithEmailAndPassword(auth, email, pass);
          await U.updateProfile(cred.user, { displayName: name }).catch(() => {});
          /* the profile may be written before the email is confirmed (see the database rules), so the name is ready on first visit */
          await F.setDoc(F.doc(store, "data/users/" + cred.user.uid, "profile"), { name, lic, addr: "", opening: {} }).catch(() => {});
          await U.sendEmailVerification(cred.user, { url: location.href.split("#")[0] }).catch(() => {});
          waitForEmail(cred.user);
        } finally { creating = null; }
      });
    };
    $g("formReset").onsubmit = ev => {
      ev.preventDefault();
      const email = $g("resetEmail").value.trim();
      if (!email) { say("formMsg", "Enter your email address."); return; }
      busy($g("formReset"), async () => {
        await U.sendPasswordResetEmail(auth, email, { url: location.href.split("#")[0] });
        form("formIn");
        $g("inEmail").value = email;
        say("formMsg", "If an account uses " + email + ", a link to choose a new password is on its way. Look in your spam folder too.", true);
      });
    };
    $g("googleBtn").onclick = () => {
      say("formMsg", "");
      U.signInWithPopup(auth, provider).catch(error => { const m = authProblem(error); if (m) say("formMsg", m); });
    };

    /* --- confirming the email address --- */
    let creating = null;
    function waitForEmail(user) {
      screen("verify");
      text.hidden = true; button.hidden = true;
      $g("verifyEmail").textContent = user.email || "";
      say("verifyMsg", "");
    }
    $g("verifyDone").onclick = async () => {
      const user = auth.currentUser;
      if (!user) { openForms(""); return; }
      $g("verifyDone").disabled = true;
      try {
        await U.reload(user);
        if (!auth.currentUser.emailVerified) { say("verifyMsg", "Your email address is not confirmed yet. Click the link in the email first."); return; }
        await auth.currentUser.getIdToken(true);
        enter(auth.currentUser);
      } catch (error) { say("verifyMsg", authProblem(error)); }
      finally { $g("verifyDone").disabled = false; }
    };
    $g("verifyResend").onclick = async () => {
      try { await U.sendEmailVerification(auth.currentUser, { url: location.href.split("#")[0] }); say("verifyMsg", "Sent again. It can take a few minutes.", true); }
      catch (error) { say("verifyMsg", authProblem(error)); }
    };
    $g("verifyOut").onclick = () => U.signOut(auth);

    /* --- signed in --- */
    let signedIn = null;
    function enter(user) {
      if (signedIn) return;
      signedIn = user.uid;
      gate.hidden = true;
      const bar = document.createElement("div");
      bar.id = "account";
      const who = document.createElement("span");
      who.textContent = "Signed in as " + (user.email || "your account");
      const out = document.createElement("button");
      out.type = "button";
      out.textContent = "Sign out";
      out.onclick = () => U.signOut(auth);
      bar.append(who, out);
      document.querySelector(".cover").prepend(bar);
      ready({ uid: user.uid, store, F, reader });
    }
    U.onAuthStateChanged(auth, user => {
      if (signedIn) {
        /* signing out or switching account starts the page afresh, so no entries stay on screen */
        if (!user || user.uid !== signedIn) location.reload();
        return;
      }
      if (!user) { if ($g("gateForms").hidden) { openForms(); form("formIn"); } return; }
      if (creating) return;
      if (usesPassword(user) && !user.emailVerified) { waitForEmail(user); return; }
      enter(user);
    });
  }

  /* Optional photo reading with Gemini through Firebase AI Logic (free tier). Off unless config.js has a reCAPTCHA site key. */
  async function photoReader(app) {
    const pr = window.PHOTO_READING;
    if (!pr || !pr.recaptchaSiteKey || pr.recaptchaSiteKey === "PASTE_HERE") return null;
    try {
      const [C, AI] = await Promise.all([import(SDK + "firebase-app-check.js"), import(SDK + "firebase-ai.js")]);
      /* Google now issues reCAPTCHA keys through Fraud Defense (reCAPTCHA Enterprise); "v3" keeps older classic keys working */
      const Provider = pr.provider === "v3" ? C.ReCaptchaV3Provider : C.ReCaptchaEnterpriseProvider;
      C.initializeAppCheck(app, { provider: new Provider(pr.recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
      const ai = AI.getAI(app, { backend: new AI.GoogleAIBackend() });
      const model = AI.getGenerativeModel(ai, { model: pr.model || "gemini-4-hydrogen", generationConfig: { responseMimeType: "application/json", temperature: 0 } });
      const part = blob => new Promise((ok, fail) => {
        const r = new FileReader();
        r.onload = () => ok({ inlineData: { data: String(r.result).split(",")[1], mimeType: blob.type || "image/jpeg" } });
        r.onerror = fail;
        r.readAsDataURL(blob);
      });
      const problem = error => {
        const m = String((error && (error.message || error.code)) || "");
        if (/429|quota|RESOURCE_EXHAUSTED|rate/i.test(m)) return { code: "rate_limited", message: m };
        if (/app.?check|recaptcha/i.test(m)) return { code: "app_check", message: "This website could not pass App Check. Check the reCAPTCHA site key in config.js, and the secret key in Firebase App Check." };
        if (/403|PERMISSION_DENIED|not been used|disabled|api-not-enabled/i.test(m)) return { code: "off", message: "Photo reading is not switched on in Firebase. Open AI Logic in the Firebase console and press Get started." };
        if (/404|not found|model/i.test(m)) return { code: "model", message: "The reading model was not found. Check the model name in config.js." };
        return { code: "failed", message: m.slice(0, 200) };
      };
      const read = async (input, opts) => {
        const images = await Promise.all(((opts && opts.images) || []).map(part));
        if (navigator.onLine === false) throw { code: "failed", message: "You are offline." };
        try {
          const result = await model.generateContent([{ text: String(input) }, ...images]);
          return { text: result.response.text(), truncated: false };
        } catch (error) { throw problem(error); }
      };
      read.limits = async () => ({ images: true });
      return read;
    } catch (error) {
      return null;
    }
  }

  function database(s) {
    const F = s.F;
    const CODES = { "permission-denied": "permission_denied", "unauthenticated": "revoked", "resource-exhausted": "resource_exhausted", "invalid-argument": "invalid_argument" };
    const problem = error => ({ code: CODES[error && error.code] || "unavailable" });
    async function send(job) {
      /* without a connection Firestore would wait silently, so say so at once and keep the typing */
      if (navigator.onLine === false) throw { code: "unavailable" };
      try { return await job(); } catch (error) { throw problem(error); }
    }
    return {
      collection(path) {
        return {
          doc(id) {
            const ref = F.doc(s.store, path, id);
            return {
              get: () => send(async () => { const snap = await F.getDoc(ref); return { exists: snap.exists() }; }),
              set: data => send(() => F.setDoc(ref, data)),
              /* merge keeps the other entries in the same month; updateDoc would replace them all */
              update: data => send(() => F.setDoc(ref, data, { merge: true }))
            };
          },
          limit(count) {
            return {
              onSnapshot(next, fail) {
                return F.onSnapshot(
                  F.query(F.collection(s.store, path), F.limit(count)),
                  { includeMetadataChanges: true },
                  snap => next({ docs: snap.docs.map(d => ({ id: d.id, data: () => d.data() })), metadata: { fromCache: snap.metadata.fromCache } }),
                  error => fail(problem(error))
                );
              }
            };
          }
        };
      }
    };
  }

  const downloads = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(new Blob([data], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return { status: "saved" };
    }
  };

  window.claude = {
    async use(name) {
      const s = await session;
      if (name === "db") return database(s);
      if (name === "user") return { id: async () => s.uid };
      if (name === "sample") return s.reader;
      return name === "downloads" ? downloads : null;
    }
  };
  boot();
})();
/* Connects the logbook to your own Firebase project: accounts (email and password, or Google) and the Firestore database.
   It gives the app the same services (db, user, downloads, sample) that it uses on claude.ai. */
(function () {
  "use strict";
  const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";

  /* lets the site be installed as an app on Windows, Android and iPhone */
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  const style = document.createElement("style");
  style.textContent = `
#gate{position:fixed;inset:0;z-index:100;overflow:auto;background:#0b1433;color:#fff;font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#gate .photos{position:fixed;inset:0}
#gate .photos img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#gate .photos img:nth-child(1){object-position:62% 63%}
#gate .photos::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#08102acc 0%,#08102a88 34%,#08102a00 62%),linear-gradient(0deg,#08102a99,#08102a00 30%)}
#gate .wrap{position:relative;min-height:100%;display:flex;align-items:center;padding:28px 6vw}
#gate .card{width:100%;max-width:420px;padding:28px 28px 24px;border-radius:16px;background:#0b1230b8;border:1px solid #ffffff2e;box-shadow:0 20px 50px #0009;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
#gate h2{margin:0 0 4px;color:#d9bd78;text-transform:uppercase;letter-spacing:.16em;font-size:28px;line-height:1.15;font-weight:600}
#gate .sub{margin:0 0 16px;color:#c9d1f2;font-size:15px}
#gate p{overflow-wrap:anywhere}
#gate .tabs{display:flex;gap:4px;margin:0 0 14px;background:#ffffff14;border-radius:10px;padding:4px}
#gate .tabs button{flex:1;padding:8px;border:0;border-radius:7px;background:none;color:#c9d1f2;font:600 15px inherit;cursor:pointer}
#gate .tabs button[aria-selected=true]{background:#fff;color:#101c3d}
#gate label{display:block;font-size:13px;color:#c9d1f2;margin:10px 0 3px}
#gate input{width:100%;box-sizing:border-box;font:16px inherit;padding:10px 12px;border-radius:8px;border:1px solid #ffffff40;background:#ffffff14;color:#fff}
#gate input:focus{outline:2px solid #d9bd78;outline-offset:1px}
#gate .go{width:100%;margin-top:16px;padding:12px;font:600 16px inherit;border:0;border-radius:8px;background:#d9bd78;color:#101c3d;cursor:pointer}
#gate .go:disabled{opacity:.6;cursor:default}
#gate .alt{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:10px;padding:11px;font:600 15px inherit;border:0;border-radius:8px;background:#fff;color:#101c3d;cursor:pointer}
#gate .or{display:flex;align-items:center;gap:10px;margin:16px 0 0;color:#a9b3db;font-size:13px}
#gate .or::before,#gate .or::after{content:"";flex:1;height:1px;background:#ffffff30}
#gate .link{background:none;border:0;padding:0;color:#d9bd78;font:14px inherit;text-decoration:underline;cursor:pointer}
#gate .msg{margin:12px 0 0;font-size:14px;color:#ffd0c8}
#gate .msg.ok{color:#a8ecc9}
#gate .row{display:flex;justify-content:space-between;align-items:center;margin-top:10px}
#gate .small{font-size:13px;color:#a9b3db;margin:12px 0 0}
#gate [hidden]{display:none!important}
@media (max-aspect-ratio:1/1){#gate .photos{position:absolute;inset:0 0 auto 0;height:50vh}#gate .photos img:nth-child(1){object-position:42% 64%}#gate .photos::after{background:linear-gradient(180deg,#0b143300 55%,#0b1433 100%)}#gate .wrap{align-items:flex-start;justify-content:center;padding:40vh 16px 24px}#gate .card{background:#0b1230e6}}
#account{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end;max-width:1840px;margin:0 auto;padding:8px 16px 0;font-size:13px;color:#c9d1f2}
#account button{font-size:13px;padding:4px 10px;background:none;color:#fff;border-color:#ffffff55}`;
  document.head.appendChild(style);

  const G_ICON = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.2 5.6c4.2-3.9 7.1-9.6 7.1-16.9z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.7 2.3-8.7 2.3-6.3 0-11.6-4.1-13.5-9.7l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>';
  const gate = document.createElement("div");
  gate.id = "gate";
  gate.innerHTML = `
<div class="photos" aria-hidden="true"><img src="hero-1.jpg" alt="" class="on"></div>
<div class="wrap"><div class="card">
  <h2>Pilot Logbook</h2>
  <p class="sub">Your EASA logbook in the cloud. Only you can see your entries.</p>
  <p id="gateText" class="msg" role="status" hidden></p>
  <div id="gateForms" hidden>
    <div class="tabs" role="tablist"><button type="button" role="tab" id="tabIn" aria-selected="true">Sign in</button><button type="button" role="tab" id="tabUp" aria-selected="false">Create account</button></div>
    <form id="formIn" novalidate>
      <label for="inEmail">Email address</label><input id="inEmail" type="email" autocomplete="email" required>
      <label for="inPass">Password</label><input id="inPass" type="password" autocomplete="current-password" required>
      <div class="row"><span></span><button type="button" class="link" id="forgotLink">Forgot password?</button></div>
      <button class="go" type="submit">Sign in</button>
    </form>
    <form id="formUp" novalidate hidden>
      <label for="upName">Full name</label><input id="upName" autocomplete="name" maxlength="80" required>
      <label for="upLic">Licence number <span style="opacity:.7">(optional)</span></label><input id="upLic" maxlength="40">
      <label for="upEmail">Email address</label><input id="upEmail" type="email" autocomplete="email" required>
      <label for="upPass">Choose a password</label><input id="upPass" type="password" autocomplete="new-password" minlength="8" required>
      <label for="upPass2">Type the password again</label><input id="upPass2" type="password" autocomplete="new-password" required>
      <button class="go" type="submit">Create account</button>
      <p class="small">We will send an email to confirm your address.</p>
    </form>
    <form id="formReset" novalidate hidden>
      <p class="small" style="margin-top:0">Enter your email address. We will send you a link to choose a new password.</p>
      <label for="resetEmail">Email address</label><input id="resetEmail" type="email" autocomplete="email" required>
      <button class="go" type="submit">Send reset link</button>
      <div class="row"><button type="button" class="link" id="backLink">Back to sign in</button><span></span></div>
    </form>
    <div id="googleBox"><div class="or">or</div><button type="button" class="alt" id="googleBtn">${G_ICON}<span>Continue with Google</span></button></div>
    <p id="formMsg" class="msg" role="alert" hidden></p>
  </div>
  <div id="verifyBox" hidden>
    <p>We sent a confirmation link to <b id="verifyEmail"></b>. Open the email and click the link, then come back here.</p>
    <p class="small">Can't find it? Look in your spam folder.</p>
    <button type="button" class="go" id="verifyDone">I have confirmed my email</button>
    <div class="row"><button type="button" class="link" id="verifyResend">Send the email again</button><button type="button" class="link" id="verifyOut">Use another account</button></div>
    <p id="verifyMsg" class="msg" role="alert" hidden></p>
  </div>
  <button type="button" class="go" id="gateButton" hidden></button>
</div></div>`;
  document.body.appendChild(gate);
  const $g = id => gate.querySelector("#" + id);
  const text = $g("gateText"), button = $g("gateButton");

  function screen(which) {
    gate.hidden = false;
    $g("gateForms").hidden = which !== "forms";
    $g("verifyBox").hidden = which !== "verify";
  }
  function show(message, label, action) {
    screen("message");
    text.hidden = !message;
    text.textContent = message || "";
    button.hidden = !label;
    button.textContent = label || "";
    button.onclick = action || null;
  }
  function say(box, message, good) {
    const el = $g(box);
    el.hidden = !message;
    el.textContent = message || "";
    el.classList.toggle("ok", !!good);
  }

  let ready;
  const session = new Promise(resolve => { ready = resolve; });

  function authProblem(error) {
    const code = (error && error.code) || "";
    const known = {
      "auth/popup-closed-by-user": "", "auth/cancelled-popup-request": "",
      "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups for this site, then try again.",
      "auth/unauthorized-domain": "Firebase does not trust this address yet. In the Firebase console, open Authentication, then Settings, then Authorized domains, and add " + location.hostname + ".",
      "auth/operation-not-allowed": "This way of signing in is switched off. In the Firebase console, open Authentication, then Sign-in method, and enable Email/Password and Google.",
      "auth/email-already-in-use": "An account with this email address already exists. Sign in instead, or use Forgot password.",
      "auth/invalid-email": "That email address does not look right.",
      "auth/missing-email": "Enter your email address.",
      "auth/weak-password": "Choose a longer password, at least 8 characters.",
      "auth/missing-password": "Enter your password.",
      "auth/invalid-credential": "The email address or password is wrong.",
      "auth/invalid-login-credentials": "The email address or password is wrong.",
      "auth/wrong-password": "The email address or password is wrong.",
      "auth/user-not-found": "The email address or password is wrong.",
      "auth/user-disabled": "This account has been switched off.",
      "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
      "auth/network-request-failed": "No connection. Check your internet and try again."
    };
    return code in known ? known[code] : "That did not work (" + (code || "unknown error") + "). Try again.";
  }
  const usesPassword = user => (user.providerData || []).some(p => p && p.providerId === "password");

  async function boot() {
    const config = window.FIREBASE_CONFIG;
    if (!config || ["apiKey", "authDomain", "projectId", "appId"].some(k => !config[k] || config[k] === "PASTE_HERE")) {
      show("This site is not connected to your cloud yet. Paste your Firebase settings into config.js, then reload.");
      return;
    }
    let A, U, F;
    try {
      [A, U, F] = await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map(name => import(SDK + name)));
    } catch (error) {
      show("The cloud library could not be loaded. Check your connection.", "Try again", () => location.reload());
      return;
    }
    let auth, store, app;
    try {
      app = A.initializeApp(config);
      auth = U.getAuth(app);
      store = F.getFirestore(app);
    } catch (error) {
      show("The settings in config.js were not accepted. Copy them again from the Firebase console.");
      return;
    }
    const reader = await photoReader(app);
    const provider = new U.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    /* --- the forms --- */
    const forms = { formIn: "tabIn", formUp: "tabUp", formReset: null };
    function form(name) {
      Object.keys(forms).forEach(f => { $g(f).hidden = f !== name; });
      $g("tabIn").setAttribute("aria-selected", name === "formIn");
      $g("tabUp").setAttribute("aria-selected", name === "formUp");
      gate.querySelector(".tabs").hidden = name === "formReset";
      $g("googleBox").hidden = name === "formReset";
      say("formMsg", "");
    }
    function openForms(message, good) { screen("forms"); text.hidden = true; button.hidden = true; if (message !== undefined) say("formMsg", message, good); }
    $g("tabIn").onclick = () => form("formIn");
    $g("tabUp").onclick = () => form("formUp");
    $g("forgotLink").onclick = () => { $g("resetEmail").value = $g("inEmail").value; form("formReset"); $g("resetEmail").focus(); };
    $g("backLink").onclick = () => form("formIn");
    async function busy(formEl, job) {
      const go = formEl.querySelector(".go");
      go.disabled = true;
      say("formMsg", "");
      try { await job(); } catch (error) { const m = authProblem(error); if (m) say("formMsg", m); } finally { go.disabled = false; }
    }
    $g("formIn").onsubmit = ev => {
      ev.preventDefault();
      const email = $g("inEmail").value.trim(), pass = $g("inPass").value;
      if (!email || !pass) { say("formMsg", "Enter your email address and password."); return; }
      busy($g("formIn"), () => U.signInWithEmailAndPassword(auth, email, pass));
    };
    $g("formUp").onsubmit = ev => {
      ev.preventDefault();
      const name = $g("upName").value.trim().slice(0, 80), lic = $g("upLic").value.trim().slice(0, 40), email = $g("upEmail").value.trim(), pass = $g("upPass").value;
      if (!name) { say("formMsg", "Enter your full name."); return; }
      if (!email) { say("formMsg", "Enter your email address."); return; }
      if (pass.length < 8) { say("formMsg", "Choose a password of at least 8 characters."); return; }
      if (pass !== $g("upPass2").value) { say("formMsg", "The two passwords are not the same."); return; }
      busy($g("formUp"), async () => {
        creating = { name, lic };
        try {
          const cred = await U.createUserWithEmailAndPassword(auth, email, pass);
          await U.updateProfile(cred.user, { displayName: name }).catch(() => {});
          /* the profile may be written before the email is confirmed (see the database rules), so the name is ready on first visit */
          await F.setDoc(F.doc(store, "data/users/" + cred.user.uid, "profile"), { name, lic, addr: "", opening: {} }).catch(() => {});
          await U.sendEmailVerification(cred.user, { url: location.href.split("#")[0] }).catch(() => {});
          waitForEmail(cred.user);
        } finally { creating = null; }
      });
    };
    $g("formReset").onsubmit = ev => {
      ev.preventDefault();
      const email = $g("resetEmail").value.trim();
      if (!email) { say("formMsg", "Enter your email address."); return; }
      busy($g("formReset"), async () => {
        await U.sendPasswordResetEmail(auth, email, { url: location.href.split("#")[0] });
        form("formIn");
        $g("inEmail").value = email;
        say("formMsg", "If an account uses " + email + ", a link to choose a new password is on its way. Look in your spam folder too.", true);
      });
    };
    $g("googleBtn").onclick = () => {
      say("formMsg", "");
      U.signInWithPopup(auth, provider).catch(error => { const m = authProblem(error); if (m) say("formMsg", m); });
    };

    /* --- confirming the email address --- */
    let creating = null;
    function waitForEmail(user) {
      screen("verify");
      text.hidden = true; button.hidden = true;
      $g("verifyEmail").textContent = user.email || "";
      say("verifyMsg", "");
    }
    $g("verifyDone").onclick = async () => {
      const user = auth.currentUser;
      if (!user) { openForms(""); return; }
      $g("verifyDone").disabled = true;
      try {
        await U.reload(user);
        if (!auth.currentUser.emailVerified) { say("verifyMsg", "Your email address is not confirmed yet. Click the link in the email first."); return; }
        await auth.currentUser.getIdToken(true);
        enter(auth.currentUser);
      } catch (error) { say("verifyMsg", authProblem(error)); }
      finally { $g("verifyDone").disabled = false; }
    };
    $g("verifyResend").onclick = async () => {
      try { await U.sendEmailVerification(auth.currentUser, { url: location.href.split("#")[0] }); say("verifyMsg", "Sent again. It can take a few minutes.", true); }
      catch (error) { say("verifyMsg", authProblem(error)); }
    };
    $g("verifyOut").onclick = () => U.signOut(auth);

    /* --- signed in --- */
    let signedIn = null;
    function enter(user) {
      if (signedIn) return;
      signedIn = user.uid;
      gate.hidden = true;
      const bar = document.createElement("div");
      bar.id = "account";
      const who = document.createElement("span");
      who.textContent = "Signed in as " + (user.email || "your account");
      const out = document.createElement("button");
      out.type = "button";
      out.textContent = "Sign out";
      out.onclick = () => U.signOut(auth);
      bar.append(who, out);
      document.querySelector(".cover").prepend(bar);
      ready({ uid: user.uid, store, F, reader });
    }
    U.onAuthStateChanged(auth, user => {
      if (signedIn) {
        /* signing out or switching account starts the page afresh, so no entries stay on screen */
        if (!user || user.uid !== signedIn) location.reload();
        return;
      }
      if (!user) { if ($g("gateForms").hidden) { openForms(); form("formIn"); } return; }
      if (creating) return;
      if (usesPassword(user) && !user.emailVerified) { waitForEmail(user); return; }
      enter(user);
    });
  }

  /* Optional photo reading with Gemini through Firebase AI Logic (free tier). Off unless config.js has a reCAPTCHA site key. */
  async function photoReader(app) {
    const pr = window.PHOTO_READING;
    if (!pr || !pr.recaptchaSiteKey || pr.recaptchaSiteKey === "PASTE_HERE") return null;
    try {
      const [C, AI] = await Promise.all([import(SDK + "firebase-app-check.js"), import(SDK + "firebase-ai.js")]);
      /* Google now issues reCAPTCHA keys through Fraud Defense (reCAPTCHA Enterprise); "v3" keeps older classic keys working */
      const Provider = pr.provider === "v3" ? C.ReCaptchaV3Provider : C.ReCaptchaEnterpriseProvider;
      C.initializeAppCheck(app, { provider: new Provider(pr.recaptchaSiteKey), isTokenAutoRefreshEnabled: true });
      const ai = AI.getAI(app, { backend: new AI.GoogleAIBackend() });
      const model = AI.getGenerativeModel(ai, { model: pr.model || "gemini-4-hydrogen", generationConfig: { responseMimeType: "application/json", temperature: 0 } });
      const part = blob => new Promise((ok, fail) => {
        const r = new FileReader();
        r.onload = () => ok({ inlineData: { data: String(r.result).split(",")[1], mimeType: blob.type || "image/jpeg" } });
        r.onerror = fail;
        r.readAsDataURL(blob);
      });
      const problem = error => {
        const m = String((error && (error.message || error.code)) || "");
        if (/429|quota|RESOURCE_EXHAUSTED|rate/i.test(m)) return { code: "rate_limited", message: m };
        if (/app.?check|recaptcha/i.test(m)) return { code: "app_check", message: "This website could not pass App Check. Check the reCAPTCHA site key in config.js, and the secret key in Firebase App Check." };
        if (/403|PERMISSION_DENIED|not been used|disabled|api-not-enabled/i.test(m)) return { code: "off", message: "Photo reading is not switched on in Firebase. Open AI Logic in the Firebase console and press Get started." };
        if (/404|not found|model/i.test(m)) return { code: "model", message: "The reading model was not found. Check the model name in config.js." };
        return { code: "failed", message: m.slice(0, 200) };
      };
      const read = async (input, opts) => {
        const images = await Promise.all(((opts && opts.images) || []).map(part));
        if (navigator.onLine === false) throw { code: "failed", message: "You are offline." };
        try {
          const result = await model.generateContent([{ text: String(input) }, ...images]);
          return { text: result.response.text(), truncated: false };
        } catch (error) { throw problem(error); }
      };
      read.limits = async () => ({ images: true });
      return read;
    } catch (error) {
      return null;
    }
  }

  function database(s) {
    const F = s.F;
    const CODES = { "permission-denied": "permission_denied", "unauthenticated": "revoked", "resource-exhausted": "resource_exhausted", "invalid-argument": "invalid_argument" };
    const problem = error => ({ code: CODES[error && error.code] || "unavailable" });
    async function send(job) {
      /* without a connection Firestore would wait silently, so say so at once and keep the typing */
      if (navigator.onLine === false) throw { code: "unavailable" };
      try { return await job(); } catch (error) { throw problem(error); }
    }
    return {
      collection(path) {
        return {
          doc(id) {
            const ref = F.doc(s.store, path, id);
            return {
              get: () => send(async () => { const snap = await F.getDoc(ref); return { exists: snap.exists() }; }),
              set: data => send(() => F.setDoc(ref, data)),
              /* merge keeps the other entries in the same month; updateDoc would replace them all */
              update: data => send(() => F.setDoc(ref, data, { merge: true }))
            };
          },
          limit(count) {
            return {
              onSnapshot(next, fail) {
                return F.onSnapshot(
                  F.query(F.collection(s.store, path), F.limit(count)),
                  { includeMetadataChanges: true },
                  snap => next({ docs: snap.docs.map(d => ({ id: d.id, data: () => d.data() })), metadata: { fromCache: snap.metadata.fromCache } }),
                  error => fail(problem(error))
                );
              }
            };
          }
        };
      }
    };
  }

  const downloads = {
    async save({ filename, data }) {
      const url = URL.createObjectURL(new Blob([data], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      return { status: "saved" };
    }
  };

  window.claude = {
    async use(name) {
      const s = await session;
      if (name === "db") return database(s);
      if (name === "user") return { id: async () => s.uid };
      if (name === "sample") return s.reader;
      return name === "downloads" ? downloads : null;
    }
  };
  boot();
})();
