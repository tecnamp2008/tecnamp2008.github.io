"""Adds details to airports.json from OurAirports (public domain, ourairports.com).

Keeps every airport already in the list, with the same code, and appends to each row:
  elevation in feet, type (L large, M medium, S small, H heliport, W seaplane base, B balloon port, C closed),
  flags: 1 control tower (a TWR frequency), 2 scheduled airline service, 4 flight information (AFIS/INFO),
  8 "International" in the name or a large airport, 16 grass or other unpaved runways only,
  and runways as "13L:132,31R:312" (runway end and true heading).
Run by .github/workflows/update-airports.yml. With --offline DIR it reads the three CSV files from DIR (for tests).
"""
import csv, datetime, io, json, os, re, sys, urllib.request

BASE = "https://davidmegginson.github.io/ourairports-data/"
TYPES = {"large_airport": "L", "medium_airport": "M", "small_airport": "S", "heliport": "H", "seaplane_base": "W", "balloonport": "B", "closed": "C"}
INTL = re.compile(r"internation|\bintl\b|internacional|internazionale|nemzetk|mi[eę]dzynarod|mezin[aá]rod|medzin[aá]rod|uluslararas|me[dđ]unarod|mednarod|rahvusvahel|starptautisk|tarptautin|kansainv[aä]li|international", re.I)
UNPAVED = re.compile(r"turf|grass|grs|gre|sod|dirt|gravel|grv|gvl|soil|earth|clay|sand|unpaved|natural|ground|lat|treated|mat", re.I)
PAVED = re.compile(r"asp|con|pem|bit|tar|paved|pav|macadam|bet", re.I)


def read(name, offline):
    if offline:
        with open(os.path.join(offline, name), encoding="utf-8") as f:
            return list(csv.DictReader(f))
    with urllib.request.urlopen(BASE + name, timeout=120) as r:
        return list(csv.DictReader(io.TextIOWrapper(r, encoding="utf-8")))


def main():
    offline = sys.argv[sys.argv.index("--offline") + 1] if "--offline" in sys.argv else None
    root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    path = os.path.join(root, "airports.json")
    data = json.load(open(path, encoding="utf-8"))
    rows = data["airports"]
    airports = read("airports.csv", offline)
    freqs = read("airport-frequencies.csv", offline)
    runways = read("runways.csv", offline)
    if len(airports) < 1000 and not offline:
        sys.exit("The OurAirports download looks incomplete; airports.json was not changed.")
    by = {}
    for key in ("gps_code", "ident", "icao_code"):  # later keys win: ICAO code first
        for a in airports:
            if a.get(key):
                by[a[key].upper()] = a
    tower, info = set(), set()
    for f in freqs:
        t, d = (f.get("type") or "").upper(), (f.get("description") or "").upper()
        ref = f.get("airport_ref")
        if t in ("TWR", "TOWER") or re.search(r"\bTOWER\b|\bTWR\b", d):
            tower.add(ref)
        elif t in ("AFIS", "INFO", "FIS", "A/G", "RADIO") or re.search(r"\bINFO\b|\bAFIS\b|\bRADIO\b", d):
            info.add(ref)
    surf, rwys = {}, {}
    for r in runways:
        if r.get("closed") == "1":
            continue
        for end in ("le", "he"):
            ident = (r.get(end + "_ident") or "").strip().upper()
            if not re.match(r"^\d{1,2}[LCRWGU]?$", ident):
                continue
            try:
                hdg = int(round(float(r.get(end + "_heading_degT") or ""))) % 360
            except ValueError:
                hdg = (int(re.match(r"\d+", ident).group()) * 10) % 360
            rwys.setdefault(r.get("airport_ref"), []).append(ident.zfill(2 if ident[:2].isdigit() or len(ident) == 1 else 3) + ":" + str(hdg))
        s = (r.get("surface") or "").strip()
        k = "paved" if PAVED.search(s) and not UNPAVED.search(s.replace("ASPH", "")) else "unpaved" if UNPAVED.search(s) else "paved" if s else "unknown"
        surf.setdefault(r.get("airport_ref"), set()).add(k)
    out, found = [], 0
    for row in rows:
        row = list(row[:7]) + [""] * (7 - len(row[:7]))
        a = by.get(str(row[0]).upper())
        elev, typ, flags, rw = None, "", 0, ""
        if a:
            found += 1
            try:
                elev = int(round(float(a.get("elevation_ft") or "")))
            except ValueError:
                elev = None
            typ = TYPES.get(a.get("type"), "")
            ref = a.get("id")
            if ref in tower: flags |= 1
            if (a.get("scheduled_service") or "").lower() == "yes": flags |= 2
            if ref in info and ref not in tower: flags |= 4
            if typ == "L" or INTL.search(a.get("name") or "") or INTL.search(a.get("keywords") or ""): flags |= 8
            s = surf.get(ref, set())
            if s and s <= {"unpaved"}: flags |= 16
            rw = ",".join(dict.fromkeys(rwys.get(ref, [])))
        out.append(row + [elev, typ, flags, rw])
    data["airports"] = out
    data["fields"] = ["icao", "name", "lat", "lon", "country", "city", "iata", "elevation_ft", "type", "flags", "runways"]
    data["flags"] = {"1": "control tower", "2": "scheduled airline service", "4": "flight information (AFIS)", "8": "international", "16": "unpaved runways only"}
    data["types"] = {v: k for k, v in TYPES.items()}
    data["details_built"] = datetime.date.today().isoformat()
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(out)} airports, {found} matched in OurAirports, {sum(1 for r in out if r[9] & 1)} with a tower.")


if __name__ == "__main__":
    main()
