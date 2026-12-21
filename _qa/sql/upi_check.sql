-- Verbatra - is UPI live on the Razorpay account? (every QA run, STEP 2; read-only; run with execute_sql)
-- Asks the read-only Edge Function `payment-methods`, which asks Razorpay's Methods API. No key or customer data comes back.
-- 1. Send the request:
select net.http_get('https://cgjlfxyhyesxrqvcvlyh.supabase.co/functions/v1/payment-methods', timeout_milliseconds := 15000) as id;
-- 2. About 5 seconds later, in a second call, read the answer (use the id from step 1):
-- select status_code, error_msg, content from net._http_response where id = <id>;
-- EXPECTED: status 200, mode "live", one_time.upi = true, one_time.upi_intent = true, subscriptions.upi = true.
-- Anything else = learners cannot pay by UPI: report it as the FIRST problem. Fix is in the Razorpay dashboard (Arnav):
--   certificates: Account & Settings > Payment Methods > UPI;  plans: Subscriptions > Settings > UPI.
-- Known: UPI apps open only on a phone in normal (not "Desktop site") mode; desktop checkout shows a UPI QR instead.
