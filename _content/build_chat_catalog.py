"""Writes /chat-catalog.json: what Ask Verbatra suggests for a keyword (Arnav, 23 Dec 2026: "keyword se tool suggest
kare, uske baare mein bataye, aur usse related courses bhi de").

Tools (name, link, what it does, steps, English + Hinglish keywords, related courses and blogs) come from
_content/chat_tools.json. Courses and blogs come from _content/registry.json, so a new course or blog is in the
catalog by itself (keywords from its title, plus 'course_keywords' in chat_tools.json if set).
The `chat` Edge Function reads https://www.verbatra.com/chat-catalog.json; the widget reads it as a fallback.
Run by sync_nav.sync() after every blog/course build. `--check` exits 1 if the file is stale or a link is broken."""
import io, json, os, re, sys, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STOP = set("a an and the of for in on to with your you how what why is are its it's it from by under every that this "
           "india indian non lawyer course courses guide practical essentials masterclass drafting execution & and legal law "
           "act agreement agreements contract contracts setup strategy business businesses startup startups founder founders "
           "every first thing things get right before hire customer team without when where out date new should say send got "
           "read run them back changed doesn thrown after days within point pass report six hours skip bites draft corporate "
           "changes 2023 2026 compliance".split())

def plain(s): return html.unescape(re.sub(r"<[^>]+>", "", s or "")).replace("\u2014", "-").strip()

def title_keywords(t):
    words = [w for w in re.findall(r"[a-z0-9]+", plain(t).lower()) if w not in STOP and len(w) > 2]
    return words

def build():
    src = json.load(io.open(os.path.join(ROOT, "_content", "chat_tools.json"), encoding="utf-8"))
    reg = json.load(io.open(os.path.join(ROOT, "_content", "registry.json"), encoding="utf-8"))
    problems = []
    courses = []
    ck = src.get("course_keywords", {})
    for c in sorted(reg["courses"], key=lambda c: c.get("number", 99)):
        cid = c["id"]; url = "/course-%s.html" % cid
        if not os.path.exists(os.path.join(ROOT, url[1:])): problems.append("course page missing: " + url)
        kws = list(dict.fromkeys([k.lower() for k in ck.get(cid, [])] + title_keywords(c["title"])))
        courses.append({"id": cid, "title": plain(c["title"]), "url": url, "summary": plain(c.get("summary", "")),
                        "modules": sum(1 for i in c.get("items", []) if not re.match(r"Quiz", plain(i))), "keywords": kws})
    cids = {c["id"] for c in courses}
    for k in ck:
        if k not in cids: problems.append("course_keywords for unknown course: " + k)
    blogs = [{"slug": b["slug"], "title": plain(b["title"]), "url": "/" + b["file"], "keywords": title_keywords(b["title"])}
             for b in sorted(reg["blogs"], key=lambda b: b.get("date", ""), reverse=True)]
    bslugs = {b["slug"] for b in blogs}
    tools = []
    for t in src["tools"]:
        if not os.path.exists(os.path.join(ROOT, t["url"].lstrip("/"))): problems.append("tool page missing: " + t["url"])
        for c in t.get("courses", []):
            if c not in cids: problems.append("%s: unknown course %s" % (t["id"], c))
        for b in t.get("blogs", []):
            if b not in bslugs: problems.append("%s: unknown blog %s" % (t["id"], b))
        if not t.get("keywords") or not t.get("names"): problems.append(t["id"] + ": no names / keywords")
        tools.append({k: t[k] for k in ("id", "name", "url", "about", "steps", "names", "keywords", "courses", "blogs")})
    out = json.dumps({"tools": tools, "courses": courses, "blogs": blogs}, ensure_ascii=False, indent=1) + "\n"
    return out, problems

def write(check=False):
    path = os.path.join(ROOT, "chat-catalog.json"); new, problems = build()
    if problems: raise SystemExit("chat-catalog problems:\n  " + "\n  ".join(problems))
    old = io.open(path, encoding="utf-8").read() if os.path.exists(path) else ""
    if old != new and not check: io.open(path, "w", encoding="utf-8").write(new)
    return old != new

if __name__ == "__main__":
    stale = write(check="--check" in sys.argv)
    if "--check" in sys.argv:
        print("chat-catalog.json STALE (run python3 _content/build_chat_catalog.py)" if stale else "chat-catalog.json current")
        sys.exit(1 if stale else 0)
    print("chat-catalog.json written")
