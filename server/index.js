/*
 * Budget app — Plaid backend
 * Holds your Plaid secret (NEVER put it in the phone app) and talks to Plaid
 * on the app's behalf. Defaults to Plaid's free SANDBOX (fake banks).
 */
const express = require('express');
const cors = require('cors');
require('dotenv').config();
const fs = require('fs');
const { Configuration, PlaidApi, PlaidEnvironments } = require('plaid');

const {
  PLAID_CLIENT_ID,
  PLAID_SECRET,
  PLAID_ENV = 'sandbox',
  APP_TOKEN = '',           // optional shared secret so only your app can call this server
  PORT = 8080,
} = process.env;

if (!PLAID_CLIENT_ID || !PLAID_SECRET) {
  console.warn('WARNING: PLAID_CLIENT_ID / PLAID_SECRET are not set. Set them in environment variables.');
}

const plaid = new PlaidApi(new Configuration({
  basePath: PlaidEnvironments[PLAID_ENV] || PlaidEnvironments.sandbox,
  baseOptions: { headers: { 'PLAID-CLIENT-ID': PLAID_CLIENT_ID, 'PLAID-SECRET': PLAID_SECRET } },
}));

const app = express();
app.use(cors());                 // your own server; allow the app to call it
app.use(express.json());

// Optional lightweight auth: if APP_TOKEN is set, require a matching header on /api routes.
app.use((req, res, next) => {
  if (APP_TOKEN && req.path.startsWith('/api')) {
    if (req.get('x-app-token') !== APP_TOKEN) return res.status(401).json({ error: 'unauthorized' });
  }
  next();
});

// --- token storage (sandbox: a JSON file is fine; note free hosts wipe it on redeploy) ---
const TOKENS_FILE = process.env.TOKENS_FILE || '/tmp/plaid-tokens.json';
function loadTokens() { try { return JSON.parse(fs.readFileSync(TOKENS_FILE, 'utf8')); } catch { return {}; } }
function saveTokens(t) { try { fs.writeFileSync(TOKENS_FILE, JSON.stringify(t)); } catch (e) { console.error('token save failed', e.message); } }

function plaidErr(e) { return (e.response && e.response.data) ? e.response.data : { error_message: e.message }; }

app.get('/', (_req, res) => res.send('Budget Plaid backend is running. ENV=' + PLAID_ENV));

// 1) Create a Link token — the app uses this to open Plaid Link.
app.post('/api/create_link_token', async (_req, res) => {
  try {
    const r = await plaid.linkTokenCreate({
      user: { client_user_id: 'budget-user' },
      client_name: 'Budget',
      products: ['transactions'],
      country_codes: ['US', 'CA'],
      language: 'en',
    });
    res.json({ link_token: r.data.link_token });
  } catch (e) { res.status(500).json(plaidErr(e)); }
});

// 2) Exchange the public token (from Link success) for a permanent access token; store it server-side.
app.post('/api/exchange_public_token', async (req, res) => {
  try {
    const { public_token } = req.body;
    const ex = await plaid.itemPublicTokenExchange({ public_token });
    const access_token = ex.data.access_token;
    const item_id = ex.data.item_id;
    const tokens = loadTokens(); tokens[item_id] = access_token; saveTokens(tokens);

    const acc = await plaid.accountsGet({ access_token });
    let institution = 'Bank';
    try {
      const item = await plaid.itemGet({ access_token });
      const instId = item.data.item.institution_id;
      if (instId) {
        const inst = await plaid.institutionsGetById({ institution_id: instId, country_codes: ['US', 'CA'] });
        institution = inst.data.institution.name;
      }
    } catch { /* institution name is optional */ }

    res.json({ item_id, institution, accounts: acc.data.accounts.map(mapAccount) });
  } catch (e) { res.status(500).json(plaidErr(e)); }
});

// 3) Fresh balances for a connected item.
app.post('/api/accounts', async (req, res) => {
  try {
    const at = tokenFor(req, res); if (!at) return;
    const acc = await plaid.accountsBalanceGet({ access_token: at });
    res.json({ accounts: acc.data.accounts.map(mapAccount) });
  } catch (e) { res.status(500).json(plaidErr(e)); }
});

// 4) Transactions in a date range (YYYY-MM-DD), paginated.
app.post('/api/transactions', async (req, res) => {
  try {
    const at = tokenFor(req, res); if (!at) return;
    const { start_date, end_date } = req.body;
    let all = [], total = Infinity, offset = 0;
    while (all.length < total) {
      const r = await getTxns({ access_token: at, start_date, end_date, options: { count: 100, offset } });
      total = r.data.total_transactions;
      all = all.concat(r.data.transactions);
      offset = all.length;
      if (r.data.transactions.length === 0) break;
    }
    res.json({ transactions: all.map(t => ({
      id: t.transaction_id,
      accountId: t.account_id,
      amount: t.amount,                       // Plaid: positive = money out (expense)
      date: t.date,
      name: t.name,
      category: (t.personal_finance_category && t.personal_finance_category.primary)
                || (t.category && t.category[0]) || 'OTHER',
      currency: t.iso_currency_code,
      pending: t.pending,
    })) });
  } catch (e) { res.status(500).json(plaidErr(e)); }
});

// helpers
function mapAccount(a) {
  return { id: a.account_id, name: a.name, mask: a.mask, type: a.type, subtype: a.subtype,
           balance: a.balances.current, available: a.balances.available, currency: a.balances.iso_currency_code };
}
function tokenFor(req, res) {
  const { item_id } = req.body;
  const at = loadTokens()[item_id];
  if (!at) { res.status(404).json({ error_message: 'Unknown item_id. Reconnect the bank.' }); return null; }
  return at;
}
async function getTxns(args, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try { return await plaid.transactionsGet(args); }
    catch (e) {
      const code = e.response && e.response.data && e.response.data.error_code;
      if (code === 'PRODUCT_NOT_READY') { await new Promise(r => setTimeout(r, 2500)); continue; }
      throw e;
    }
  }
  throw new Error('Transactions are still preparing. Try Sync again in a moment.');
}

app.listen(PORT, () => console.log('Budget Plaid backend listening on port', PORT, '(env:', PLAID_ENV + ')'));
