"""Emails the whole logbook as a PDF once a month, just after midnight (Budapest time) on the 1st.

Runs on GitHub Actions. It signs in to the logbook with the account's key (the same key as the
iPhone widget), reads the entries, makes the PDF with the website's own printable logbook
(a summary page, then every logbook page as a left and a right sheet, A4 landscape), and sends it
from a Gmail account with an app password to the email address of the logbook account.
Nothing private is printed, because the run log of a public repository can be read by anyone.

Repository secrets it needs: LOGBOOK_KEY, SMTP_USER, SMTP_PASSWORD. Optional: MAIL_TO (send to
another address than the account's), SMTP_HOST (if the sending account is not Gmail).
"""
import base64, datetime, json, os, shutil, smtplib, subprocess, sys, tempfile, urllib.parse, urllib.request
from email.message import EmailMessage
from zoneinfo import ZoneInfo

API_KEY = "AIzaSyCePA1So0k7XhTD5oG_98fjSCtcYff26ho"  # the website's public Firebase key, as in config.js
PROJECT = "logbook-5b717"
SITE = "https://tecnamp2008.github.io/"
TZ = ZoneInfo("Europe/Budapest")
ALERT_DAYS = 60



def stop(text, code=1):
    print(text)
    sys.exit(code)


def call(url, data=None, token=None, method=None):
    headers = {"Content-Type": "application/json"} if isinstance(data, (dict, list)) else {"Content-Type": "application/x-www-form-urlencoded"}
    if token:
        headers["Authorization"] = "Bearer " + token
    body = json.dumps(data).encode() if isinstance(data, (dict, list)) else (urllib.parse.urlencode(data).encode() if data else None)
    req = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        if e.code == 404 and method is None and data is None:
            return None
        stop(f"The request to {urllib.parse.urlsplit(url).netloc} was refused (HTTP {e.code}). If this keeps happening, copy a new key from Pilot details on the website into the LOGBOOK_KEY secret.")


def value(v):
    """Turns a Firestore REST value into a plain Python value."""
    if "mapValue" in v:
        return {k: value(x) for k, x in v["mapValue"].get("fields", {}).items()}
    if "arrayValue" in v:
        return [value(x) for x in v["arrayValue"].get("values", [])]
    if "integerValue" in v:
        return int(v["integerValue"])
    if "doubleValue" in v:
        return float(v["doubleValue"])
    for k in ("stringValue", "booleanValue", "timestampValue"):
        if k in v:
            return v[k]
    return None


def fmt_dur(n):
    n = round(n or 0)
    return f"{n // 60}:{n % 60:02d}"


def make_pdf(entries, profile, documents, period, until, today):
    """Builds the PDF with the website's printable logbook and headless Chrome."""
    repo = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    chrome = os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("google-chrome-stable") or shutil.which("chromium") or shutil.which("chromium-browser")
    if not chrome:
        stop("Chrome was not found on this computer, so the PDF could not be made.")
    with tempfile.TemporaryDirectory() as d:
        data = os.path.join(d, "data.json"); page = os.path.join(d, "logbook.html"); pdf = os.path.join(d, "logbook.pdf")
        keep = ("name", "lic", "addr", "opening")
        with open(data, "w") as f:
            json.dump({"entries": entries, "profile": {k: profile.get(k) for k in keep if profile.get(k) is not None}, "documents": documents, "period": period, "until": until, "today": today}, f)
        r = subprocess.run(["node", os.path.join(repo, ".github", "scripts", "build_pdf.js"), os.path.join(repo, "index.html"), data, page], capture_output=True, text=True, timeout=120)
        if r.returncode != 0:
            stop("The logbook pages could not be made (node). It will be tried again at the next run.")
        r = subprocess.run([chrome, "--headless=new", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer", "--print-to-pdf-no-header",
                            "--run-all-compositor-stages-before-draw", "--virtual-time-budget=15000", "--print-to-pdf=" + pdf, "file://" + page],
                           capture_output=True, text=True, timeout=180)
        if not os.path.exists(pdf) or os.path.getsize(pdf) < 1000:
            stop("The PDF could not be made (Chrome). It will be tried again at the next run.")
        with open(pdf, "rb") as f:
            return f.read()


def main():
    need = ["LOGBOOK_KEY", "SMTP_USER", "SMTP_PASSWORD"]
    missing = [n for n in need if not os.environ.get(n)]
    if missing:
        stop("Not set up yet. Add these repository secrets: " + ", ".join(missing) + ". The steps are on the website under Pilot details, Monthly email.")
    send_now = os.environ.get("SEND_NOW") == "true"
    now = datetime.datetime.now(TZ)
    if not send_now and not (now.day == 1 and now.hour < 12):
        stop("Not the first of the month in Budapest yet, so nothing is sent today.", 0)
    ended = (now.replace(day=1) - datetime.timedelta(days=1)) if now.day == 1 else now
    period = ended.strftime("%Y-%m")
    label = ended.strftime("%B %Y")

    tok = call("https://securetoken.googleapis.com/v1/token?key=" + API_KEY, {"grant_type": "refresh_token", "refresh_token": os.environ["LOGBOOK_KEY"].strip()})
    token, uid = tok.get("id_token"), tok.get("user_id")
    if not token or not uid:
        stop("The logbook key was not accepted. Copy a new key from Pilot details into the LOGBOOK_KEY secret.")
    try:
        claims = json.loads(base64.urlsafe_b64decode(token.split(".")[1] + "=="))
    except Exception:
        claims = {}
    mail_to = (os.environ.get("MAIL_TO") or claims.get("email") or "").strip()
    if not mail_to:
        stop("The logbook account has no email address. Add a MAIL_TO secret with the address to send to.")
    base = f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents/data/users/{uid}"

    mark = call(base + "/mail", token=token)
    if not send_now and mark and value({"mapValue": mark}).get("last") == period:
        stop(f"The logbook for {label} was already sent.", 0)

    # only these fields are read, so scans of documents are not downloaded
    mask = "".join("&mask.fieldPaths=" + f for f in ["entries", "name", "lic", "opening", "items"])
    docs, page = [], ""
    while True:
        r = call(base + "?pageSize=300" + mask + ("&pageToken=" + urllib.parse.quote(page) if page else ""), token=token) or {}
        for d in r.get("documents", []):
            docs.append((d["name"].rsplit("/", 1)[-1], value({"mapValue": {"fields": d.get("fields", {})}})))
        page = r.get("nextPageToken")
        if not page:
            break

    entries, profile, documents = [], {}, []
    for name, d in docs:
        if name.startswith("m-"):
            for i, e in (d.get("entries") or {}).items():
                if isinstance(e, dict) and not e.get("del") and e.get("date"):
                    entries.append(dict(e, id=i))
        elif name == "profile":
            profile = d
        elif name == "docs":
            documents = [m for m in (d.get("items") or {}).values() if isinstance(m, dict) and not m.get("del") and m.get("title")]
    entries.sort(key=lambda e: e["date"] + " " + (e.get("off") or "99:99") + " " + e["id"])

    opening = profile.get("opening") or {}
    flights = [e for e in entries if e.get("t") != "s"]
    sims = [e for e in entries if e.get("t") == "s"]
    tot = lambda k, lst: sum(e.get(k) or 0 for e in lst) + (opening.get(k) or 0)
    total, pic, dual, night = tot("total", flights), tot("pt", flights), tot("dual", flights), tot("night", flights)
    sim = sum(e.get("dur") or 0 for e in sims) + (opening.get("fstd") or 0)
    ldg = sum((e.get("ldgD") or 0) + (e.get("ldgN") or 0) for e in flights) + (opening.get("ldgD") or 0) + (opening.get("ldgN") or 0)
    in_month = [e for e in entries if e["date"].startswith(period)]

    today = now.date()
    alerts = []
    for m in documents:
        if m.get("expires"):
            days = (datetime.date.fromisoformat(m["expires"]) - today).days
            if days <= ALERT_DAYS:
                alerts.append((days, m["title"], m["expires"]))
    alerts.sort()

    who = (profile.get("name") or "").strip()
    lines = [f"Hello{' ' + who.split()[0] if who else ''},", "",
             f"Attached is your whole logbook as a PDF, at the end of {label}: a summary page,", "then every logbook page as a left and a right sheet (A4 landscape), ready to print.", "",
             f"Total flight time   {fmt_dur(total)}",
             f"PIC                 {fmt_dur(pic)}",
             f"Dual                {fmt_dur(dual)}",
             f"Night               {fmt_dur(night)}",
             f"Landings            {ldg}",
             f"Simulator           {fmt_dur(sim)}",
             f"Entries             {len(flights)} flights, {len(sims)} simulator sessions",
             f"Added in {label:<11} {len(in_month)} entries", ""]
    if alerts:
        lines.append("Documents that need attention:")
        for days, title, exp in alerts:
            lines.append(f"  - {title}: " + (f"expired {-days} days ago" if days < 0 else "expires today" if days == 0 else f"expires in {days} days") + f" ({exp})")
        lines.append("")
    lines += [SITE]

    pdf = make_pdf(entries, profile, documents, period, entries[-1]["date"] if entries else today.isoformat(), today.isoformat())
    msg = EmailMessage()
    msg["Subject"] = f"Pilot logbook, {label}" + (f" · {len(alerts)} document reminder" + ("s" if len(alerts) > 1 else "") if alerts else "")
    msg["From"] = f"Pilot Logbook <{os.environ['SMTP_USER'].strip()}>"
    msg["To"] = mail_to
    msg.set_content("\n".join(lines))
    msg.add_attachment(pdf, maintype="application", subtype="pdf", filename=f"Pilot-logbook-{period}.pdf")
    host = (os.environ.get("SMTP_HOST") or "smtp.gmail.com").strip()
    try:
        with smtplib.SMTP_SSL(host, 465, timeout=60) as s:
            s.login(os.environ["SMTP_USER"].strip(), os.environ["SMTP_PASSWORD"].replace(" ", "").strip())
            s.send_message(msg)
    except smtplib.SMTPAuthenticationError:
        stop("The email account refused the sign-in. Check SMTP_USER and SMTP_PASSWORD (a Gmail app password, not your normal password).")
    except Exception as e:
        stop("The email could not be sent (" + type(e).__name__ + "). It will be tried again at the next run.")

    call(base + "/mail?updateMask.fieldPaths=last&updateMask.fieldPaths=at", {"fields": {"last": {"stringValue": period}, "at": {"stringValue": now.isoformat(timespec="seconds")}}}, token=token, method="PATCH")
    print(f"Sent the logbook for {label}: {len(entries)} entries, PDF {len(pdf) // 1024} KB.")


if __name__ == "__main__":
    main()
