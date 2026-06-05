# Budget — Bank Sync Backend (Plaid)

This little server lets the Budget app connect to banks through **Plaid**.
It holds your Plaid **secret key** so the key never lives in the phone app.
It starts in Plaid's **sandbox** (fake banks) so you can prove everything works
for free before touching real accounts.

```
Phone app  ⇄  THIS server (your secret key)  ⇄  Plaid  ⇄  banks
```

---

## Step 1 — Get free Plaid sandbox keys

1. Sign up at https://dashboard.plaid.com/signup (free).
2. In the dashboard go to **Developers → Keys**.
3. Copy your **client_id** and your **Sandbox secret**.

No bank approval is needed for sandbox.

## Step 2 — Deploy this server to Render (free)

1. Put this `server/` folder in a GitHub repo (or use Render's "Deploy from a folder").
2. On https://render.com create a **New → Web Service**.
3. Settings:
   - **Build command:** `npm install`
   - **Start command:** `npm start`
4. Add **Environment Variables** (Render dashboard → Environment):
   - `PLAID_CLIENT_ID` = your client_id
   - `PLAID_SECRET` = your sandbox secret
   - `PLAID_ENV` = `sandbox`
   - `APP_TOKEN` = a long random string you invent (you'll paste the same one into the app)
5. Deploy. Render gives you a URL like `https://budget-bank.onrender.com`.
   Open it in a browser — you should see "Budget Plaid backend is running".

> Railway is the same idea: new project → deploy this folder → add the same
> environment variables. Both have a free tier.

> Note: free hosts may "sleep" and wipe local files, so a connected bank may need
> reconnecting after a redeploy. That's fine for sandbox. For production you'd add
> a small database instead of the JSON token file.

## Step 3 — Point the app at your server

In the Budget app, open **Bank sync → Sync settings** and enter:
- **Server URL:** your Render URL (e.g. `https://budget-bank.onrender.com`)
- **App token:** the same `APP_TOKEN` string you set on Render

## Step 4 — Connect a sandbox bank

1. Tap **Connect a bank**.
2. Pick any bank (e.g. "First Platypus Bank").
3. Sandbox login: username **user_good**, password **pass_good**
   (if asked for a code, use **1234**).
4. Tap **Sync transactions** — fake transactions import into the current month and
   account balances appear.

---

## Going live later (Phase 2)

When you're ready for real accounts: in the Plaid dashboard request **Production**
access, get your **production** secret, then on Render change `PLAID_SECRET` to the
production secret and `PLAID_ENV` to `production`. The app needs no changes.

## Endpoints (for reference)

- `POST /api/create_link_token`
- `POST /api/exchange_public_token`  body: `{ public_token }`
- `POST /api/accounts`               body: `{ item_id }`
- `POST /api/transactions`           body: `{ item_id, start_date, end_date }`

All `/api` routes require header `x-app-token: <APP_TOKEN>` when `APP_TOKEN` is set.
