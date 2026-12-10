"""Back-up van HS Net naar de branch hs-backups (zie .github/workflows/hs-backup.yml).

Gebruik: python3 hs_backup.py <map met de uitgecheckte branch hs-backups>
- laatste/hsnet.json      : altijd de nieuwste versie (alleen herschreven als er iets veranderd is)
- momentopnames/hsnet-JJJJ-MM-DD.json : op de 1e en de 16e van de maand, blijven bewaard
- archief/<id>.json       : elke oude dienstregeling uit het archief van de Worker, één keer
Bevat niets geheims: alleen wat de Worker al openbaar laat lezen (?hsnet, ?hsarch, ?hsstatus).
"""
import datetime, json, os, sys, urllib.request

API = "https://hs-trein.mitchell-middelbosch.workers.dev/"
root = sys.argv[1]


def get(q):
    req = urllib.request.Request(API + q, headers={"User-Agent": "hs-backup", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def write(path, data):
    """Schrijft alleen als de inhoud anders is; geeft True terug als er iets veranderd is."""
    full = os.path.join(root, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    txt = json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True) + "\n"
    if os.path.exists(full) and open(full, encoding="utf-8").read() == txt:
        return False
    open(full, "w", encoding="utf-8").write(txt)
    return True


net = get("?hsnet").get("net")
if not net or not isinstance(net.get("st"), list):
    sys.exit("HS Net leeg of niet bereikbaar: geen back-up gemaakt")
try:
    status = get("?hsstatus").get("status")
except Exception:
    status = None

today = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=1))).date()
changed = []
if write("laatste/hsnet.json", {"gemaakt": today.isoformat(), "net": net, "status": status}):
    changed.append("laatste")
if today.day in (1, 16):
    snap = "momentopnames/hsnet-%s.json" % today.isoformat()
    if not os.path.exists(os.path.join(root, snap)) and write(snap, {"gemaakt": today.isoformat(), "net": net, "status": status}):
        changed.append(snap)
try:
    for a in get("?hsarch").get("list") or []:
        p = "archief/%s.json" % a["id"]
        if not os.path.exists(os.path.join(root, p)):
            arch = get("?hsarch=" + a["id"]).get("arch")
            if arch and write(p, arch):
                changed.append(p)
except Exception as e:
    print("archief overgeslagen:", e)

info = {"lijnen": len(net.get("ln") or []), "stations": len(net.get("st") or []), "rev": net.get("rev"), "concept": (net.get("nx") or {}).get("d")}
print("HS Net:", info, "| veranderd:", ", ".join(changed) or "niets")
with open(os.environ.get("GITHUB_OUTPUT", os.devnull), "a") as f:
    f.write("changed=%s\n" % ("1" if changed else "0"))
    f.write("msg=Back-up HS Net %s (%s lijnen, %s stations)%s\n" % (today.isoformat(), info["lijnen"], info["stations"], "" if not changed else ": " + ", ".join(changed)))
