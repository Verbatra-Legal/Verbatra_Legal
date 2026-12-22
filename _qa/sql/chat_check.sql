-- Verbatra - is "Ask Verbatra" really answering? (every QA run, STEP 1; run with execute_sql; read-only, no data written)
-- Why: the browser QC mocks the network, and the log check only sees errors when real visitors happen to ask.
-- On 22 Dec 2026 Google retired gemini-2.0-flash and every answer failed with "Sorry, something went wrong" for
-- hours while all checks were green. This asks the LIVE `chat` function a real question, like the widget does.
-- 1. Send a follow-up in Hinglish WITH the earlier turn, like the widget does (tests conversation + language + search):
select net.http_post('https://cgjlfxyhyesxrqvcvlyh.supabase.co/functions/v1/chat',
  body := '{"question":"kitne mahine ka banana chahiye?","history":[{"role":"user","text":"Mujhe ghar ke liye rent agreement banana hai"},{"role":"assistant","text":"Aap Verbatra ke Rent Agreement tool se bana sakte hain: https://www.verbatra.com/rent.html"}]}'::jsonb,
  headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 60000) as id;
-- 2. About 15-30 seconds later, in a second call, read the answer (use the id from step 1):
-- select status_code, error_msg, content::jsonb->>'model' model, content::jsonb ? 'degraded' degraded,
--        content::jsonb->'sources' sources, left(content::jsonb->>'answer', 800) answer from net._http_response where id = <id>;
-- EXPECTED: status 200; a non-empty "answer" that stays on the RENT agreement (11 months / registration), written in
-- Hinglish, a "model" name, NO "degraded":true. "sources" may be empty (the bot lists only pages it used).
-- Send ONE probe per run: the Gemini key is on a small quota, and test calls use it up for real visitors.
-- FAIL (report on the FIRST line, the widget is broken for every visitor):
--   status 500 / "error"        -> read "error": Embed failed / Match failed / ListModels failed (Gemini key or quota),
--   "degraded":true              -> the generate model failed; the function_logs line "chat degraded:" says why.
--   A retired model fixes itself (the function rediscovers the newest Flash model); a bad or expired GEMINI_API_KEY,
--   or a used-up quota, can only be fixed by Arnav in the Supabase dashboard (Edge Functions > Secrets) / Google AI Studio.
-- Function source: _supabase/functions/chat/index.ts (deploy it with verify_jwt OFF).
