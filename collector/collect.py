"""
Collects snowfall that already fell at each resort from sources a browser
cannot read directly, and writes one JSON file the app reads.

Runs hourly on GitHub Actions (.github/workflows/collect.yml). Sources:

  report  The resort's own snow report (ski patrol's morning snow stake).
          Winter Park and Arapahoe Basin: Mountain Powder feed.
          Steamboat too (same feed).
          Copper: the plain-text endpoint Copper publishes for automated readers.
          Aspen Snowmass's four mountains: the feed behind its snow report page.
  patrol  Ski patrol's on-mountain weather stations, as published hourly by the
          Colorado Avalanche Information Center (stations.avalanche.state.co.us).
  noaa    NOAA's National Snowfall Analysis (NOHRSC), a 4 km grid of observed
          snowfall built from stations, observers and radar, every 6 hours.

The app adds the SNOTEL stations itself (src/lib/observed.ts), live.

Usage: python collector/collect.py out.json
"""

import json
import math
import re
import sys
import tempfile
import urllib.request
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

DENVER = ZoneInfo("America/Denver")
UA = "freshies-snow-collector/1.0"

# Resorts: location for the NOAA grid, and which feeds and stations cover them.
RESORTS = {
    "winter-park": {"lat": 39.8868, "lon": -105.7625, "mtnpowder": 5, "patrol": []},
    "arapahoe-basin": {"lat": 39.6423, "lon": -105.8717, "mtnpowder": 93, "patrol": ["CAABM"]},
    "keystone": {"lat": 39.6045, "lon": -105.9441, "patrol": ["CAKSS"]},
    "breckenridge": {"lat": 39.4806, "lon": -106.0667, "patrol": []},
    "vail": {"lat": 39.6061, "lon": -106.355, "patrol": ["CAVMM", "CAVPQ"]},
    "copper": {"lat": 39.5022, "lon": -106.1511, "copper": True, "patrol": []},
    "steamboat": {"lat": 40.4572, "lon": -106.8045, "mtnpowder": 6, "patrol": []},
    "crested-butte": {"lat": 38.8991, "lon": -106.9658, "patrol": []},
    "aspen-mountain": {"lat": 39.1861, "lon": -106.8186, "aspen": "AspenMountain", "patrol": ["CAAXM", "CAAXT", "CAAXH"]},
    "aspen-highlands": {"lat": 39.182, "lon": -106.8556, "aspen": "AspenHighlands", "patrol": ["CACL9", "CANWD"]},
    "snowmass": {"lat": 39.2084, "lon": -106.949, "aspen": "Snowmass", "patrol": ["CATLS"]},
    # Buttermilk has no station of its own; Highlands' Cloud 9 is about 2 miles away.
    "buttermilk": {"lat": 39.2058, "lon": -106.8608, "aspen": "Buttermilk", "patrol": ["CACL9"]},
}

PATROL_NAMES = {
    "CAABM": ("A-Basin Mid-Mountain", 11660),
    "CAKSS": ("Keystone Snow Study plot", 11761),
    "CAVMM": ("Vail Mid-Mountain", 10303),
    "CAVPQ": ("Vail Patrol HQ", 11248),
    "CAAXM": ("Aspen Mountain, Gents Ridge base", 10122),
    "CAAXT": ("Aspen Mountain, Gents Ridge top", 11162),
    "CAAXH": ("Aspen Mountain, Far East", 11250),
    "CACL9": ("Aspen Highlands, Cloud 9", 10828),
    "CANWD": ("Aspen Highlands, Northwoods", 11800),
    "CATLS": ("Snowmass, Timberline", 11522),
}

# Last night = lifts close (4 PM) to first chair (8 AM), Denver time.
OVERNIGHT_START_HOUR = 16
OVERNIGHT_END_HOUR = 8


def get(url, timeout=60):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def last_night_window(now):
    """(start, end) of last night as aware datetimes; end is clipped to now."""
    local = now.astimezone(DENVER)
    midnight = local.replace(hour=0, minute=0, second=0, microsecond=0)
    start = midnight - timedelta(hours=24 - OVERNIGHT_START_HOUR)
    end = min(local, midnight + timedelta(hours=OVERNIGHT_END_HOUR))
    return start, end


def num(s):
    try:
        v = float(s)
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------- reports

def mtnpowder_report(resort_id):
    feed = json.loads(get(f"https://mtnpowder.com/feed?resortId={resort_id}"))
    r = feed.get("SnowReport") or {}
    updated = r.get("LastUpdate")
    for key in ("SummitArea", "MidMountainArea", "BaseArea"):
        a = r.get(key) or {}
        vals = [num(a.get(k)) for k in ("SinceLiftsClosedIn", "Last72HoursIn", "Last7DaysIn")]
        if all(v is not None for v in vals):
            return {
                "lastNight": vals[0],
                "past3": vals[1],
                "past7": vals[2],
                "updated": int(datetime.strptime(updated, "%Y-%m-%dT%H:%M:%S%z").timestamp()),
                "area": a.get("Name") or "",
            }
    return None


def copper_report():
    text = get("https://api.coppercolorado.com/api/v1/dor/agent-friendly/snow-reports").decode("utf-8", "replace")

    def field(label):
        m = re.search(re.escape(label) + r":\s*([\d.]+)", text)
        return num(m.group(1)) if m else None

    m = re.search(r"Published Date:\s*(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)", text)
    if not m:
        return None
    updated = datetime.strptime(m.group(1), "%Y-%m-%d %H:%M:%S").replace(tzinfo=DENVER)
    vals = [field("Overnight snow amount"), field("72 Hour Total"), field("7 Day Total")]
    if any(v is None for v in vals):
        return None
    return {"lastNight": vals[0], "past3": vals[1], "past7": vals[2], "updated": int(updated.timestamp()), "area": ""}


def aspen_report(mountain):
    """Aspen Snowmass publishes 24 h, 72 h and 7-day totals but no overnight number:
    its 24 h total, reported about 7 AM, stands in for last night."""
    d = json.loads(get(f"https://www.aspensnowmass.com/AspenSnowmass/SnowReport/Feed?mountain={mountain}"))
    vals = [num((d.get(k) or {}).get("inches")) for k in ("snow24Hours", "snow72Hours", "snow7Days")]
    if any(v is None for v in vals) or not d.get("lastUpdated"):
        return None
    updated = datetime.strptime(d["lastUpdated"], "%I:%M %p %b %d, %Y").replace(tzinfo=DENVER)
    return {"lastNight": vals[0], "past3": vals[1], "past7": vals[2], "updated": int(updated.timestamp()), "area": "24 h total"}


# ---------------------------------------------------------------- patrol stations (CAIC)

def caic_hourly(station, now, hours=192):
    """Hourly rows, oldest first: list of (aware datetime, {column: float or None})."""
    local = now.astimezone(DENVER)
    url = (
        "https://stations.avalanche.state.co.us/tabular.php?title=&st=" + station
        + "&date=" + local.strftime("%Y-%m-%d+%H") + f"&unit=e&area=caic&range={hours}"
    )
    page = get(url).decode("utf-8", "replace")
    header = re.search(r"<font color=red>(.*?)</font>", page)
    if not header:
        return []
    cols = header.group(1).split()[2:]  # drop "Date Time"
    rows = []
    for line in re.findall(r'<span style="background-color: #[0-9a-f]+">(.*?)</span>', page):
        parts = re.sub(r"<[^>]+>", "", line).split()
        # 2026 Dec 13 06:00 pm  then one value per column
        if len(parts) < 5 + len(cols):
            continue
        t = datetime.strptime(" ".join(parts[:5]), "%Y %b %d %I:%M %p").replace(tzinfo=DENVER)
        rows.append((t, {c: num(v) for c, v in zip(cols, parts[5:5 + len(cols)])}))
    rows.sort(key=lambda r: r[0])
    return rows


def rolling_median(vals, half):
    out = []
    for i in range(len(vals)):
        w = sorted(vals[max(0, i - half):i + half + 1])
        out.append(w[len(w) // 2])
    return out


def series(rows, col):
    """
    (times, values) for one column, cleaned:
      - readings of 0 while the half-day around them is well above 0 are sensor dropouts, and dropped;
      - a 7-hour rolling median removes spikes that last up to 3 hours (falling snow and wind
        can bounce the ultrasonic pulse, and some sensors briefly read 100 inches or more).
    """
    pts = [(t, v[col]) for t, v in rows if v.get(col) is not None]
    if len(pts) < 7:
        return [t for t, _ in pts], [v for _, v in pts]
    vals = [v for _, v in pts]
    around = rolling_median(vals, 12)  # dropouts can last 8 hours
    pts = [(t, v) for (t, v), m in zip(pts, around) if not (v == 0 and m > 3)]
    return [t for t, _ in pts], rolling_median([v for _, v in pts], 3)


def max_rise(times, vals, start, end):
    """Biggest rise above the lowest value so far, from the reading at `start` through `end`."""
    i0 = None
    for i, t in enumerate(times):
        if t <= start:
            i0 = i
    if i0 is None:
        i0 = 0
    low, rise = None, 0.0
    for t, v in zip(times[i0:], vals[i0:]):
        if t > end:
            break
        low = v if low is None else min(low, v)
        rise = max(rise, v - low)
    return rise


# The snow-height sensor reads to 0.1" but wanders by about half an inch; smaller rises count as none.
HEIGHT_MIN_RISE_IN = 1.0
# More than this in one day at one station is a sensor fault, not snow (Colorado's 24 h record is 76").
MAX_DAY_IN = 36.0


def station_method(rows, now):
    """
    'board' when the station's new-snow board is working, 'height' when only the snow-height sensor
    is usable, None when neither is. A board that read 0 all week while the height sensor saw a
    storm is broken or not being reset, so the station falls back to height.
    """
    board = series(rows, "Sno24")
    height = series(rows, "SnoHt")
    week = [(now - timedelta(hours=24 * (k + 1)), now - timedelta(hours=24 * k)) for k in range(7)]
    height_ok = len(height[0]) > 24
    if len(board[0]) > 24:
        board_seen = max(max_rise(*board, a, b) for a, b in week)
        height_seen = max(max_rise(*height, a, b) for a, b in week) if height_ok else 0
        if board_seen > 0 or height_seen < 2:
            return "board", (board, height if height_ok else None)
    if height_ok:
        return "height", (None, height)
    return None, None


# A board station also trusts its height sensor when that clearly saw more: boards are
# sometimes not reset, or read 0 through a storm.
BOARD_HEIGHT_OVERRIDE_IN = 1.5


def new_snow(method, ser, start, end):
    board, height = ser
    h = max_rise(*height, start, end) if height else 0.0
    if method == "board":
        rise = max_rise(*board, start, end)
        if h >= BOARD_HEIGHT_OVERRIDE_IN and h > rise:
            rise = h
    else:
        rise = h if h >= HEIGHT_MIN_RISE_IN else 0.0
    return None if rise > MAX_DAY_IN else round(rise, 2)


def patrol(stations, now, problems):
    """Each station's own numbers; the app weighs them (src/lib/past.ts). Stations that fail go in `problems`."""
    start, end = last_night_window(now)
    out = []
    for st in stations:
        name, elev = PATROL_NAMES.get(st, (st, None))
        try:
            rows = caic_hourly(st, now)
        except Exception as e:  # noqa: BLE001 - one bad station should not stop the rest
            problems.append(problem("patrol", name, f"could not be read ({e})"))
            continue
        if not rows:
            problems.append(problem("patrol", name, "returned no readings"))
            continue
        if now - rows[-1][0] > timedelta(hours=6):
            problems.append(problem("patrol", name, f"has not reported since {rows[-1][0].astimezone(DENVER):%a %-I %p}"))
            continue
        method, ser = station_method(rows, now)
        if not method:
            problems.append(problem("patrol", name, "has no working snow sensor"))
            continue
        days = [new_snow(method, ser, now - timedelta(hours=24 * (k + 1)), now - timedelta(hours=24 * k)) for k in range(7)]
        last_night = new_snow(method, ser, start, end)
        if None in days or last_night is None:
            problems.append(problem("patrol", name, "had a faulty reading this week; those days are left out"))
        out.append({
            "id": st,
            "name": name,
            "elevationFt": elev,
            "method": method,
            "latest": int(rows[-1][0].timestamp()),
            "lastNight": last_night,
            # A faulty day leaves the total out rather than understating it.
            "past3": round(sum(days[:3]), 2) if None not in days[:3] else None,
            "past7": round(sum(days), 2) if None not in days else None,
        })
    return out or None


# ---------------------------------------------------------------- NOAA National Snowfall Analysis

NOHRSC = "https://www.nohrsc.noaa.gov/snowfall_v2/data/"


def nohrsc_files(now):
    """{(span, valid datetime UTC): url} for this month and last."""
    out = {}
    for month in {now.strftime("%Y%m"), (now.replace(day=1) - timedelta(days=1)).strftime("%Y%m")}:
        listing = get(NOHRSC + month + "/").decode("latin-1")
        for span, stamp in set(re.findall(r"sfav2_CONUS_(6h|24h|72h)_(\d{10})\.nc", listing)):
            valid = datetime.strptime(stamp, "%Y%m%d%H").replace(tzinfo=timezone.utc)
            out[(span, valid)] = f"{NOHRSC}{month}/sfav2_CONUS_{span}_{stamp}.nc"
    return out


def nohrsc_grid(url, cache={}):  # noqa: B006 - deliberate per-run cache
    if url in cache:
        return cache[url]
    import netCDF4  # only needed here; installed in the workflow
    with tempfile.NamedTemporaryFile(suffix=".nc") as f:
        f.write(get(url, timeout=120))
        f.flush()
        d = netCDF4.Dataset(f.name)
        cache[url] = (d["lat"][:].copy(), d["lon"][:].copy(), d["Data"][:].copy())
        d.close()
    return cache[url]


def at(grid, lat, lon):
    """Snowfall in inches at the grid cell containing (lat, lon)."""
    lats, lons, data = grid
    i = abs(lats - lat).argmin()
    j = abs(lons - lon).argmin()
    v = float(data[i, j])
    return round(max(v, 0) / 0.0254, 2) if math.isfinite(v) else None


def noaa(now):
    """Per resort: last night (two 6 h analyses, 5 PM-5 AM), past 3 days (72 h), past 7 days (seven 24 h)."""
    files = nohrsc_files(now)
    start, _ = last_night_window(now)
    start_utc = start.astimezone(timezone.utc)
    # The two 6 h windows ending 06 and 12 UTC after lifts closed (5-11 PM and 11 PM-5 AM in winter).
    night = [files.get(("6h", start_utc.replace(minute=0) + timedelta(hours=h))) for h in (7, 13)]
    night_valid = start_utc.replace(minute=0) + timedelta(hours=13)
    latest72 = max((v for s, v in files if s == "72h"), default=None)
    days24 = sorted((v for s, v in files if s == "24h" and v.hour == 12), reverse=True)[:7]

    out = {}
    for rid, r in RESORTS.items():
        res = {}
        if all(night):
            vals = [at(nohrsc_grid(u), r["lat"], r["lon"]) for u in night]
            if all(v is not None for v in vals):
                res["lastNight"] = round(sum(vals), 2)
        if latest72:
            res["past3"] = at(nohrsc_grid(files[("72h", latest72)]), r["lat"], r["lon"])
            res["asOf"] = int(latest72.timestamp())
        if len(days24) == 7:
            vals = [at(nohrsc_grid(files[("24h", v)]), r["lat"], r["lon"]) for v in days24]
            if all(v is not None for v in vals):
                res["past7"] = round(sum(vals), 2)
                res["past7AsOf"] = int(days24[0].timestamp())
        res["lastNightReady"] = all(night)
        res["lastNightAsOf"] = int(night_valid.timestamp())
        out[rid] = res
    return out


# ---------------------------------------------------------------- main

def problem(source, name, message):
    print(f"{source} {name}: {message}", file=sys.stderr)
    return {"source": source, "name": name, "message": message}


# A report older than this has stopped updating (resorts publish one every morning).
REPORT_STALE = timedelta(hours=30)


def main(path):
    now = datetime.now(timezone.utc)
    # problems: sources this run expected but could not use, so the app can flag them.
    resorts = {rid: {"problems": []} for rid in RESORTS}

    for rid, r in RESORTS.items():
        problems = resorts[rid]["problems"]
        has_report = "mtnpowder" in r or r.get("copper") or "aspen" in r
        if has_report:
            try:
                if "mtnpowder" in r:
                    report = mtnpowder_report(r["mtnpowder"])
                elif r.get("copper"):
                    report = copper_report()
                else:
                    report = aspen_report(r["aspen"])
                resorts[rid]["report"] = report
                if report is None:
                    problems.append(problem("resort", "Snow report", "had no snowfall numbers"))
                elif now - datetime.fromtimestamp(report["updated"], timezone.utc) > REPORT_STALE:
                    when = datetime.fromtimestamp(report["updated"], DENVER)
                    problems.append(problem("resort", "Snow report", f"has not been updated since {when:%a %b %-d}"))
            except Exception as e:  # noqa: BLE001
                problems.append(problem("resort", "Snow report", f"could not be read ({e})"))
        if r["patrol"]:
            resorts[rid]["patrol"] = patrol(r["patrol"], now, problems)

    try:
        for rid, v in noaa(now).items():
            resorts[rid]["noaa"] = v
            if v.get("past3") is None and v.get("past7") is None:
                resorts[rid]["problems"].append(problem("noaa", "NOAA snowfall analysis", "had no data for this resort"))
    except Exception as e:  # noqa: BLE001
        for rid in RESORTS:
            resorts[rid]["problems"].append(problem("noaa", "NOAA snowfall analysis", f"could not be read ({e})"))

    out = {"generated": int(now.timestamp()), "resorts": resorts}
    with open(path, "w") as f:
        json.dump(out, f, indent=1)
    print(json.dumps(out, indent=1))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "snow.json")
