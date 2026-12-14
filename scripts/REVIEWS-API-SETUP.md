# Google reviews: switching on the live feed

Until this is done the site shows 100 real Google reviews saved in `reviews-fallback.json`.
Once it's done, `/api/reviews` pulls the newest reviews from Google itself, and the saved file
becomes the backup. Free, no billing account. About 30 minutes of clicking, plus a few days
waiting for Google to approve step 2.

**Before you start:** sign in to Google as an account that is an owner or manager of the
Loan Studio Google Business Profile (business.google.com shows Loan Studio when you are).
Use that same account for every step.

## 1. Make a Google Cloud project (2 min)
1. Go to **console.cloud.google.com**.
2. Top bar → project picker → **New project** → name it `Loan Studio Reviews` → **Create**.
3. On the project's dashboard, copy the **Project number** (digits only).

## 2. Ask Google for API access (5 min, then wait a few days)
1. Go to **support.google.com/business/contact/api_default**.
2. Choose **Application for Basic API Access**.
3. Fill in your name, the profile manager's email, `loanstudio.com.au`, and the project number.
   Reason: *"Show our own Google reviews on our website."*
4. Submit. Google emails you when it's approved. Wait for that email before step 3.

## 3. Switch the APIs on (2 min)
In the Cloud console, with the project selected: **APIs & Services → Library**. Search for and
**Enable** each of:
- Google My Business API
- My Business Account Management API
- My Business Business Information API

## 4. Set up the sign-in screen (5 min)
**APIs & Services → OAuth consent screen** (may be called **Google Auth Platform**):
1. **Get started** → App name `Loan Studio Reviews`, your email → Audience **External** → finish.
2. **Audience** page → **Publish app** → Confirm. It must say **In production**
   (in "Testing" the connection dies every 7 days).

## 5. Make the keys (2 min)
**APIs & Services → Credentials → Create credentials → OAuth client ID**:
1. Type **Web application**, name `Loan Studio website`.
2. Under **Authorised redirect URIs** add: `https://developers.google.com/oauthplayground`
3. **Create**. Keep the **Client ID** and **Client secret** window open.

## 6. Get the refresh token (3 min, once only)
1. Go to **developers.google.com/oauthplayground**.
2. Gear icon (top right) → tick **Use your own OAuth credentials** → paste the Client ID and secret.
3. Left box, bottom field: type `https://www.googleapis.com/auth/business.manage` → **Authorize APIs**.
4. Sign in as the profile manager. "Google hasn't verified this app" → **Advanced → Go to Loan Studio Reviews** → Allow.
5. Click **Exchange authorization code for tokens**. Copy the **Refresh token**.

## 7. Put the keys in Netlify (2 min)
Netlify (the Loan Studio account) → the live Loan Studio site → **Site configuration →
Environment variables → Add a variable**, three times:

| Key | Value |
|---|---|
| `GBP_CLIENT_ID` | the Client ID |
| `GBP_CLIENT_SECRET` | the Client secret |
| `GBP_REFRESH_TOKEN` | the refresh token |

Then **Deploys → Trigger deploy → Deploy site**.

## 8. Check it
Open `https://loanstudio.com.au/api/reviews`. You should see `"source":"google"` and the newest
reviews. If it says `not set up` or `unavailable`, the site is still showing the saved reviews
(nothing looks broken); check **Logs → Functions → reviews** in Netlify for the reason.

Never paste the secret or token into chats, emails or code. They only belong in Netlify.

## Refreshing the saved backup
Every few months (or any time): `node scripts/refresh-reviews.cjs` rewrites
`reviews-fallback.json` with the latest reviews.
