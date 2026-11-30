"""Fetch archival/licensed media from Wikimedia Commons or NASA with an automatic licence ledger.
Usage: python3 commons_fetch.py manifest.json OUTDIR
manifest.json: [["beat","photo","commons","File:Wright First Flight 1903Dec17.jpg","wright_1903",null,null],
                ["beat","video","commons","File:Some clip.webm","clip_slug",20,8],      # clip start s, clip dur s
                ["beat","photo","nasa","S69-39593","apollo_control",null,null]]
Only PD / CC0 / CC BY are accepted (no BY-SA, NC, ND). Writes OUTDIR/photo|video/<slug>.*, OUTDIR/licenses.json and
OUTDIR/CREDITS.txt (attribution lines for the end card). Always open each file page and read the licence yourself too."""
import json, urllib.request, urllib.parse, re, subprocess, os, time, sys
UA = {"User-Agent": "TeaserResearch/1.0 (contact: your-site.example)"}   # Commons requires a descriptive UA
M, OUT = json.load(open(sys.argv[1])), sys.argv[2]
OK = re.compile(r"^(public domain|pd|cc0|cc by( \d\.\d)?( igo)?)$", re.I)
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60)
strip = lambda s: re.sub(r"\s+", " ", re.sub("<[^>]+>", "", s or "")).strip()
def commons(title):
    q = dict(action="query", titles=title, prop="imageinfo", iiprop="url|size|extmetadata|mime", iiurlwidth=3840, format="json")
    pg = list(json.load(get("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(q)))["query"]["pages"].values())[0]
    ii = pg["imageinfo"][0]; m = ii["extmetadata"]; v = lambda k: strip(m.get(k, {}).get("value", ""))
    return dict(url=ii["url"], thumb=ii.get("thumburl"), page=ii["descriptionurl"], license=v("LicenseShortName"),
                license_url=v("LicenseUrl"), author=v("Artist") or v("Credit"), date=v("DateTimeOriginal"))
def nasa(nid):
    d = json.load(get("https://images-api.nasa.gov/search?nasa_id=" + urllib.parse.quote(nid)))["collection"]["items"][0]["data"][0]
    hrefs = [i["href"] for i in json.load(get("https://images-api.nasa.gov/asset/" + urllib.parse.quote(nid)))["collection"]["items"]]
    pick = next((h for k in ["~orig.jpg", "~large.jpg", "~orig.mp4", "~large.mp4"] for h in hrefs if h.endswith(k)), hrefs[0])
    return dict(url=pick.replace("http://", "https://"), thumb=None, page="https://images.nasa.gov/details/" + nid, license="Public domain",
                license_url="https://www.nasa.gov/nasa-brand-center/images-and-media/", author=d.get("photographer") or "NASA", date=d.get("date_created", "")[:10])
rows = []
for beat, kind, src, ident, slug, ss, dur in M:
    try:
        meta = commons(ident) if src == "commons" else nasa(ident); time.sleep(0.5)
        if not OK.match(meta["license"].strip()): print("SKIP licence", slug, meta["license"]); continue
        os.makedirs(f"{OUT}/{kind}", exist_ok=True)
        if kind == "photo":
            out = f"{OUT}/photo/{slug}.jpg"; tmp = out + ".dl"; open(tmp, "wb").write(get(meta["thumb"] or meta["url"]).read())
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, "-vf", "scale='min(3840,iw)':-2", "-q:v", "2", out], check=True); os.remove(tmp)
        else:
            out = f"{OUT}/video/{slug}.mp4"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-user_agent", UA["User-Agent"], "-ss", str(ss or 0), "-i", meta["url"], "-t", str(dur or 8), "-an",
                            "-vf", "scale='min(1920,iw)':-2,fps=30", "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", out], check=True, timeout=600)
        rows.append(dict(beat=beat, kind=kind, file=os.path.relpath(out, OUT), title=ident, **meta)); print("OK", slug, meta["license"])
    except Exception as e: print("FAIL", slug, repr(e)[:200])
json.dump(rows, open(f"{OUT}/licenses.json", "w"), indent=1)
open(f"{OUT}/CREDITS.txt", "w").write("\n".join(f'"{r["title"]}" by {r["author"]}, {r["license"]}, via {r["page"]}' for r in rows if r["license"].upper().startswith("CC BY")))
print(len(rows), "assets; attribution lines in CREDITS.txt")
