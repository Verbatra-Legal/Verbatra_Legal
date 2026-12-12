# Verbatra — Supabase setup (login + certificates)

Two things need configuring in the Supabase dashboard. Both are quick.
Until you do step 1, **email sign-in will not work** — this is almost certainly
why the login page was failing.

---

## 1. Make email sign-in send a CODE (required)

By default Supabase emails a magic **link**, not the 6-digit **code** the login
page asks for. So people would receive an email that didn't match the form in
front of them, and sign-in never completed.

**Dashboard → Authentication → Emails → Magic Link** and make sure the template
body contains the token:

```html
<h2>Your Verbatra sign-in code</h2>

<p>Enter this code to sign in:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px">{{ .Token }}</p>
<p>This code expires in 1 hour. If you didn't request it, ignore this email.</p>

<p style="font-size:12px;color:#666">
  Or sign in directly: <a href="{{ .ConfirmationURL }}">click here</a>
</p>
```

Keeping **both** `{{ .Token }}` and `{{ .ConfirmationURL }}` is deliberate —
`login.html` now handles either one. Whichever the user uses, they get signed in.

### Also check

- **Authentication → Providers → Email** — "Enable Email provider" ON.
  Password sign-in can stay off; this site is OTP-only.
- **Authentication → URL Configuration**
  - Site URL: `https://www.verbatra.com`
  - Redirect URLs — add both:
    - `https://www.verbatra.com/**`
    - `http://localhost:*/**` (only if you test locally)

> Supabase's built-in email sender is rate-limited (a few messages per hour) and
> is not meant for production volume. If real users start signing in, add an SMTP
> provider under **Project Settings → Authentication → SMTP Settings** (Resend,
> Postmark, SendGrid and similar all work). Without this, sign-in emails will
> silently stop arriving once the limit is hit.

---

## 2. Create the certificate register (required for verification)

Run **`supabase-setup.sql`** (in this repo) once:

Dashboard → **SQL Editor** → New query → paste the file → **Run**.

That creates `public.certificates` with row-level security:
anyone can *read* a certificate (so verification works for employers) and the
site can *insert* one when it is issued, but nothing can be edited or deleted
from the browser.

---

## How certificate verification now works

`/course-verify.html` checks three sources, in order, and stops at the first hit:

1. **`certificates.json`** — a plain file in this repo. Edit it, commit, done.
   Best for honouring certificates issued before the register existed.
2. **Supabase `certificates` table** — written automatically whenever a learner
   generates a certificate, so new ones verify globally with no manual work.
3. **The visitor's own browser storage** — legacy fallback, and the result is
   clearly labelled as such.

If Supabase is not set up, steps 1 and 3 still work and nothing errors.

### To honour a certificate by hand

Add it to `certificates.json` and commit:

```json
{
  "id": "VBT-2026-DC-I7S85N",
  "name": "Anusha Ajith",
  "course": "DPDP Act 2023 Compliance",
  "issued": "2026-12-08"
}
```

---

## What was removed

Payment is gone from the site completely — no Razorpay, no subscription plans,
no coupon, no monthly document limit. The Supabase functions `consume_credit`
and `get_usage_status` are no longer called by any page and can be dropped
(commented-out statements at the bottom of `supabase-setup.sql`).
