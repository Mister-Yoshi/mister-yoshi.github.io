#!/usr/bin/env python3
"""Maakt de haltelijsten per lijn voor alle bus, tram, metro en veer in Nederland
uit de GTFS-feed van OVapi (gtfs-nl.zip).

Gebruik:  python3 scripts/ov_btm.py gtfs-nl.zip data/ovbtm

Uitvoer (in de map data/ovbtm):
  meta.json       {"v": feeddatum, "t": aanmaaktijd, "n": aantal routes, "k": aantal stukken}
  <xx>.json       één van 64 stukken, gekozen op lijnnummer (zie shard()):
                  {"v": ..., "routes": {"QBUZZ_309_1": {"l": "309", "a": "QBUZZ",
                     "p": [{"b": "Groningen", "h": ["15002851", ...]}]}},
                   "stops": {"15002851": ["Assen, Busstation Marsdijk (Perron A)", 53.0177, 6.57244]}}

- Halte-sleutel = stop_code (bij OVapi de TimingPointCode), anders stop_id.
- Richting = direction_id + 1 (zoals LineDirection bij OVapi: 1 of 2).
- Alleen ritpatronen die in de komende 14 dagen rijden, dus rond een nieuwe
  dienstregeling staan oud en nieuw er even allebei in.
- Alleen standaardbibliotheek.
"""
import csv, io, json, os, sys, zipfile, datetime, unicodedata
from collections import Counter, defaultdict

DAYS = 14
RAIL = set(range(100, 200)) | {2}  # treinen horen niet bij BTM


def shard(line):
    """Zelfde functie als in index.html (ovShard)."""
    h = 0
    for ch in line:
        h = (h * 31 + ord(ch)) % 65536
    return "%02x" % (h % 64)


def rows(z, name):
    try:
        f = z.open(name)
    except KeyError:
        return
    with io.TextIOWrapper(f, encoding="utf-8-sig", newline="") as t:
        for r in csv.DictReader(t):
            yield r


def main(src, out):
    today = datetime.date.today()
    end = today + datetime.timedelta(days=DAYS)
    ymd = lambda d: d.strftime("%Y%m%d")
    lo, hi = ymd(today), ymd(end)
    z = zipfile.ZipFile(src)

    feed = ""
    for r in rows(z, "feed_info.txt"):
        feed = r.get("feed_start_date") or r.get("feed_version") or ""
        break
    if len(feed) == 8 and feed.isdigit():
        feed = feed[:4] + "-" + feed[4:6] + "-" + feed[6:]
    feed = feed or today.isoformat()

    # Welke diensten rijden in de komende 14 dagen
    active = set()
    for r in rows(z, "calendar.txt"):
        if r.get("end_date", "") >= lo and r.get("start_date", "") <= hi:
            active.add(r["service_id"])
    for r in rows(z, "calendar_dates.txt"):
        if lo <= r.get("date", "") <= hi and r.get("exception_type") == "1":
            active.add(r["service_id"])

    agency_name = {r.get("agency_id", ""): r.get("agency_name", "") for r in rows(z, "agency.txt")}

    routes = {}
    for r in rows(z, "routes.txt"):
        try:
            rt = int(r.get("route_type") or 3)
        except ValueError:
            rt = 3
        if rt in RAIL:
            continue
        a = (r.get("agency_id") or "").strip() or agency_name.get("", "")
        line = (r.get("route_short_name") or r.get("route_long_name") or "").strip()
        if not line:
            continue
        routes[r["route_id"]] = (a, line)

    trips = {}
    for r in rows(z, "trips.txt"):
        ro = routes.get(r.get("route_id"))
        if not ro or r.get("service_id") not in active:
            continue
        try:
            d = int(r.get("direction_id") or 0) + 1
        except ValueError:
            d = 1
        key = "%s_%s_%d" % (ro[0].upper().replace(" ", ""), ro[1].replace(" ", ""), d)
        trips[r["trip_id"]] = (key, ro[0], ro[1], (r.get("trip_headsign") or "").strip())
    print("routes:", len(routes), "ritten (14 dagen):", len(trips), file=sys.stderr)

    # stop_times: per rit de haltes op volgorde. Meestal gesorteerd op trip_id;
    # zo niet, dan alles in het geheugen houden.
    pat = defaultdict(Counter)      # routekey -> Counter(tuple haltes) aantal ritten
    head = defaultdict(Counter)     # (routekey, tuple) -> Counter(headsign)
    meta = {}
    used_ids = set()
    cur, buf, done, loose = None, [], set(), None

    def flush(tid, b):
        t = trips[tid]
        b.sort()
        seq = tuple(s for _, s in b)
        if len(seq) < 2:
            return
        pat[t[0]][seq] += 1
        head[(t[0], seq)][t[3]] += 1
        meta[t[0]] = (t[1], t[2])
        used_ids.update(seq)

    for r in rows(z, "stop_times.txt"):
        tid = r.get("trip_id")
        if tid not in trips:
            continue
        try:
            n = int(r.get("stop_sequence") or 0)
        except ValueError:
            n = 0
        if loose is not None:
            loose[tid].append((n, r["stop_id"]))
            continue
        if tid != cur:
            if cur is not None:
                flush(cur, buf)
                done.add(cur)
            if tid in done:  # niet gesorteerd: overschakelen
                print("stop_times niet gesorteerd, ga verder in het geheugen", file=sys.stderr)
                loose = defaultdict(list)
                loose[tid].append((n, r["stop_id"]))
                cur, buf = None, []
                continue
            cur, buf = tid, []
        buf.append((n, r["stop_id"]))
    if cur is not None and loose is None:
        flush(cur, buf)
    if loose is not None:
        for tid, b in loose.items():
            if tid not in done:
                flush(tid, b)

    # Welke kolom bevat de OVapi-haltecode (TimingPointCode, 7-8 cijfers)? Meestal stop_code,
    # maar niet in elke feed: kies de kolom met de meeste treffers.
    import re
    tpc = re.compile(r"^\d{7,8}$")
    hits, header, sample, allrows = Counter(), [], [], []
    for r in rows(z, "stops.txt"):
        if not header:
            header = list(r.keys())
        if r["stop_id"] not in used_ids:
            continue
        allrows.append(r)
        for k, v in r.items():
            if k != "stop_id" and v and tpc.match(v.strip()):
                hits[k] += 1
        if "Marsdijk" in (r.get("stop_name") or "") and len(sample) < 3:
            sample.append(r)
    col = hits.most_common(1)[0][0] if hits and hits.most_common(1)[0][1] >= 0.2 * max(1, len(allrows)) else None
    print("stops.txt kolommen:", header, "| codekolom:", col, dict(hits), file=sys.stderr)
    for r in sample:
        print("voorbeeld:", dict(r), file=sys.stderr)
    stops, code_of = {}, {}
    for r in allrows:
        sid = r["stop_id"]
        # 1) stop_ifopt "NL:Q:15002851" (zo levert OVapi het), 2) codekolom, 3) stop_id
        ifo = (r.get("stop_ifopt") or "").strip()
        m = re.match(r"^NL:Q:([A-Za-z0-9]{6,12})$", ifo)
        v = (r.get(col) or "").strip() if col else ""
        code = m.group(1) if m else (v if tpc.match(v) else sid)
        code_of[sid] = code
        try:
            stops[code] = [(r.get("stop_name") or "").strip(), round(float(r["stop_lat"]), 5), round(float(r["stop_lon"]), 5)]
        except (KeyError, ValueError):
            pass

    shards = defaultdict(lambda: {"routes": {}, "stops": {}})
    for key, cnt in pat.items():
        a, line = meta[key]
        ps = []
        for seq, n in cnt.most_common():
            h = [code_of.get(s, s) for s in seq]
            # dubbele opeenvolgende codes (twee perrons met dezelfde code) samenvoegen
            h = [c for i, c in enumerate(h) if i == 0 or c != h[i - 1]]
            b = head[(key, seq)].most_common(1)[0][0]
            if not b and h and h[-1] in stops:
                b = stops[h[-1]][0]
            if any(p["h"] == h for p in ps):
                continue
            ps.append({"b": b, "h": h})
        sh = shards[shard(line)]
        sh["routes"][key] = {"l": line, "a": a, "p": ps}
        for p in ps:
            for c in p["h"]:
                if c in stops:
                    sh["stops"][c] = stops[c]

    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith(".json"):
            os.remove(os.path.join(out, f))
    for k, sh in shards.items():
        with open(os.path.join(out, k + ".json"), "w", encoding="utf-8") as f:
            json.dump({"v": feed, "routes": sh["routes"], "stops": sh["stops"]}, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    # Haltelijst om op naam te zoeken: perrons van dezelfde halte samen (beide richtingen, alle perrons)
    grp = {}
    for sid, c in code_of.items():
        if c == sid or c not in stops:
            continue
        n, la, lo = stops[c]
        base = re.sub(r"\s*\((perron|halte|platform|kade|spoor)[^)]*\)\s*$", "", n, flags=re.I).strip()
        g = grp.setdefault(base, [base, la, lo, []])
        if c not in g[3] and len(g[3]) < 12:
            g[3].append(c)
    with open(os.path.join(out, "haltes.json"), "w", encoding="utf-8") as f:
        json.dump({"v": feed, "h": sorted([[g[0], g[1], g[2], ",".join(sorted(g[3]))] for g in grp.values()])}, f, ensure_ascii=False, separators=(",", ":"))
    # Ook per beginletter (voor de Discord-bot in de Worker: klein en snel)
    per = defaultdict(list)
    for g in grp.values():
        # zelfde normalisatie als dcHaltes() in de Worker: accenten weg, alleen a-z0-9
        nn = re.sub(r"[^a-z0-9 ]", " ", "".join(ch for ch in unicodedata.normalize("NFD", g[0].lower()) if not unicodedata.combining(ch))).strip()
        k = nn[0] if nn and nn[0].isalpha() else "_"
        per[k].append([g[0], g[1], g[2], ",".join(sorted(g[3]))])
    for k, l in per.items():
        with open(os.path.join(out, "haltes-" + k + ".json"), "w", encoding="utf-8") as f:
            json.dump({"v": feed, "h": sorted(l)}, f, ensure_ascii=False, separators=(",", ":"))
    print("haltes om te zoeken:", len(grp), file=sys.stderr)
    with open(os.path.join(out, "meta.json"), "w", encoding="utf-8") as f:
        json.dump({"v": feed, "t": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "n": len(pat), "k": len(shards),
                   "codekolom": col, "kolommen": header, "codes": sum(1 for sid, c in code_of.items() if c != sid), "haltes": len(stops),
                   "voorbeeld": [dict(r) for r in sample[:2]]}, f, ensure_ascii=False)
    print("klaar:", len(pat), "routes in", len(shards), "stukken, feed", feed, file=sys.stderr)
    if len(pat) < int(os.environ.get("OVBTM_MIN", "50")):
        sys.exit("te weinig routes, feed klopt waarschijnlijk niet")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
