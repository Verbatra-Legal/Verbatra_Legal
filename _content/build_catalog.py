"""Writes /learn-catalog.json: the public list of courses (modules, final quiz) and blogs.
The account page uses it to show course progress and blogs read. Rebuilt by sync_nav.sync(),
so every blog/course build keeps it current. `--check` exits 1 if it is stale."""
import io, json, os, re, sys, glob, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def plain(s): return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()

def build():
    reg = json.load(io.open(os.path.join(ROOT, "_content", "registry.json"), encoding="utf-8"))
    courses = []
    for c in sorted(reg["courses"], key=lambda c: c.get("number", 99)):
        cid = c["id"]
        mods = sorted(int(m) for m in re.findall(r"course-%s-m(\d+)\.html" % re.escape(cid),
                      " ".join(os.path.basename(p) for p in glob.glob(os.path.join(ROOT, "course-%s-m*.html" % cid)))))
        final = None
        for q in sorted(glob.glob(os.path.join(ROOT, "course-%s-q*.html" % cid))):
            s = io.open(q, encoding="utf-8").read()
            if '"isFinal":true' in s:
                m = re.search(r'"quizId":"([^"]+)"', s); final = m.group(1) if m else None; break
        courses.append({"id": cid, "title": plain(c["title"]), "url": "/course-%s.html" % cid,
                        "modules": ["module-%d" % n for n in mods], "final_quiz": final})
    blogs = [{"slug": b["slug"], "title": plain(b["title"]), "url": "/" + b["file"], "date": b.get("date", "")}
             for b in sorted(reg["blogs"], key=lambda b: b.get("date", ""), reverse=True)]
    # redlining practice (/redline-practice.html): My Account shows its scores and badge
    src = io.open(os.path.join(ROOT, "verbatra-practice-exercises.js"), encoding="utf-8").read()
    ex = [{"id": i, "title": d} for i, d in re.findall(r"id: '([a-z0-9-]+)', doc: '([^']+)'", src)]
    practice = {"id": "redlining-practice", "title": "Contract Redlining Practice", "url": "/redline-practice.html", "exercises": ex}
    return json.dumps({"courses": courses, "practice": practice, "blogs": blogs}, ensure_ascii=False, indent=1) + "\n"

def write(check=False):
    path = os.path.join(ROOT, "learn-catalog.json"); new = build()
    old = io.open(path, encoding="utf-8").read() if os.path.exists(path) else ""
    if old != new and not check: io.open(path, "w", encoding="utf-8").write(new)
    return old != new

if __name__ == "__main__":
    stale = write(check="--check" in sys.argv)
    if "--check" in sys.argv:
        print("learn-catalog.json STALE" if stale else "learn-catalog.json current"); sys.exit(1 if stale else 0)
    print("learn-catalog.json written")
