# Draft: Prompt Engineering for Legal Professionals (NOT live)

These 8 pages (5 modules, 3 quizzes) came in with commit 9fb3f68 (30 Dec 2026, 00:33 IST) at the repo root.
The QA run of 30 Dec 2026, 11:43 IST moved them here unchanged, because folders starting with `_` are not
published by GitHub Pages. Nothing in them was edited or deleted.

Why they were taken off the live site (unlisted pages, reachable only by typing the URL):
- no course landing page: every page linked to /course-prompt-engineering.html, which does not exist (404);
- not in `_content/registry.json`, courses.html, the sitemap, the nav or the Ask Verbatra KB;
- old green design (no verbatra-skin.css), no verbatra-learn.js (no sign-in gate, no synced progress),
  no Ask Verbatra widget, no share preview, old tab icon and theme-color;
- Quiz 3 promised "Pass to earn your free certificate" (banned copy) but issues nothing: it only writes a
  localStorage flag. Verified certificates come only from the `certificate` Edge Function.
- 7 static QA checks failed on them (3, 25, 26, 28, 35, 37, 39).

To launch the course, build it with the course builder so every page gets the current layout and wiring:
1. Write `_content/specs/course-<id>.json` (format at the top of `_content/build_course.py`): exactly
   6 modules, quizzes of 5 / 10 / 5 questions (Quiz 2 is the final with the certificate), landing texts,
   category, number, sources. This draft has 5 modules and a 10-question Quiz 3, so it needs one more module
   and its quizzes re-arranged. Pick the course id (the draft used both `pe` and `prompt-engineering`) and a
   certificate code.
2. Check every legal point on official sources (GUIDELINES section 3).
3. `python3 _content/build_course.py _content/specs/course-<id>.json`, then `bash _qa/run_all.sh`.
4. Add the pages to kb-source.json and load them with kb-build (STATE.md, STEP 1e of the QA task).
5. Delete this folder in the same commit.
