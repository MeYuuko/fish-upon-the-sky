import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

const SPREADSHEET_ID_RE = /^[a-zA-Z0-9-_]{15,100}$/;

let cachedToken: { token: string; expiresAt: number } | null = null;

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlEncodeJson(obj: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  return base64UrlEncodeBytes(bytes);
}

function pemToDer(pem: string): ArrayBuffer {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getGoogleAccessToken(): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt - 60 > nowSec) {
    return cachedToken.token;
  }

  const rawJson = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON') ?? '';
  if (!rawJson.trim()) {
    const err = new Error('Google Service Account secret is not configured.');
    (err as Error & { code?: string; status?: number }).code = 'GOOGLE_SERVICE_ACCOUNT_NOT_CONFIGURED';
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  let creds: { client_email?: string; private_key?: string };
  try {
    creds = JSON.parse(rawJson);
  } catch {
    const err = new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON.');
    (err as Error & { code?: string; status?: number }).code = 'GOOGLE_SERVICE_ACCOUNT_NOT_CONFIGURED';
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  if (!creds.client_email || !creds.private_key) {
    const err = new Error('GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key.');
    (err as Error & { code?: string; status?: number }).code = 'GOOGLE_SERVICE_ACCOUNT_NOT_CONFIGURED';
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  const header = base64UrlEncodeJson({ alg: 'RS256', typ: 'JWT' });
  const claim = base64UrlEncodeJson({
    iss: creds.client_email,
    scope: SHEETS_SCOPE,
    aud: TOKEN_URL,
    iat: nowSec,
    exp: nowSec + 3600,
  });
  const unsignedJwt = `${header}.${claim}`;

  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(creds.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(unsignedJwt),
  );
  const assertion = `${unsignedJwt}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;

  const tokenRes = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || 'Failed to obtain Google OAuth token.');
  }

  const expiresIn = Number(tokenData.expires_in) || 3600;
  cachedToken = {
    token: tokenData.access_token,
    expiresAt: nowSec + expiresIn,
  };
  return cachedToken.token;
}

async function sheetsFetch(token: string, url: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiMessage = data?.error?.message || `Google Sheets API error (${res.status})`;
    const err = new Error(apiMessage) as Error & { code?: string; status?: number };
    if (res.status === 403) {
      err.code = 'SHEET_PERMISSION_DENIED';
      err.status = 403;
    } else if (res.status === 404) {
      err.code = 'SHEET_NOT_FOUND';
      err.status = 404;
    } else {
      err.status = res.status;
    }
    throw err;
  }
  return data;
}

function toNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^\d.-]/g, '');
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

function toCellText(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

async function fetchLedger(token: string, spreadsheetId: string) {
  const ranges = [
    "'Thanh toán'!B3:G9",
    "'Thanh toán'!B20:J27",
    "'Sao kê'!A3:N202",
  ];
  const params = new URLSearchParams({
    valueRenderOption: 'UNFORMATTED_VALUE',
    dateTimeRenderOption: 'FORMATTED_STRING',
  });
  ranges.forEach((r) => params.append('ranges', r));

  const batchUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${params.toString()}`;
  const data = await sheetsFetch(token, batchUrl);
  const valueRanges = data?.valueRanges ?? [];

  const memberRows: unknown[][] = valueRanges[0]?.values ?? [];
  const transferRows: unknown[][] = valueRanges[1]?.values ?? [];
  const expenseGrid: unknown[][] = valueRanges[2]?.values ?? [];

  const members = memberRows
    .map((row, idx) => {
      const name = toCellText(row[0]);
      if (!name) return null;
      const settledText = toCellText(row[5]).toLowerCase();
      return {
        rowNumber: idx + 3,
        name,
        paid: Math.round(toNumber(row[1])),
        owed: Math.round(toNumber(row[2])),
        balance: Math.round(toNumber(row[3])),
        status: toCellText(row[4]) || 'Đã cân bằng',
        settled: settledText === 'rồi' || settledText === 'roi' || settledText === 'true' || settledText === 'yes',
      };
    })
    .filter((m): m is NonNullable<typeof m> => Boolean(m));

  const headerRow = expenseGrid[0] ?? [];
  const sheetMemberHeaders = [5, 6, 7, 8, 9, 10, 11].map(
    (colIdx, i) => toCellText(headerRow[colIdx]) || members[i]?.name || `Member ${i + 1}`,
  );

  const expenses = [];
  for (let i = 1; i < expenseGrid.length; i += 1) {
    const row = expenseGrid[i] ?? [];
    const description = toCellText(row[2]);
    const rawAmount = toNumber(row[3]);
    if (!description && rawAmount === 0) continue;

    const excludedMembers: string[] = [];
    const splitMembers: string[] = [];
    sheetMemberHeaders.forEach((memberName, mIdx) => {
      const marker = toCellText(row[5 + mIdx]).toLowerCase();
      if (marker === 'x') {
        excludedMembers.push(memberName);
      } else {
        splitMembers.push(memberName);
      }
    });

    const splitCount = toNumber(row[12]) || splitMembers.length;
    const perPerson = toNumber(row[13]) || (splitCount > 0 ? Math.round(rawAmount / splitCount) : 0);

    expenses.push({
      rowNumber: i + 3,
      stt: toNumber(row[0]) || expenses.length + 1,
      date: toCellText(row[1]),
      description,
      amount: Math.round(rawAmount),
      paidBy: toCellText(row[4]),
      excludedMembers,
      splitMembers,
      splitCount,
      perPerson: Math.round(perPerson),
    });
  }

  const transfers: Array<{ from: string; to: string; amount: number }> = [];
  if (transferRows.length > 1) {
    const recipientHeaders = transferRows[0].slice(1, 8).map(toCellText);
    for (let r = 1; r < transferRows.length; r += 1) {
      const row = transferRows[r] ?? [];
      const fromName = toCellText(row[0]);
      if (!fromName || fromName.toLowerCase().includes('tổng')) continue;
      for (let c = 0; c < recipientHeaders.length; c += 1) {
        const toName = recipientHeaders[c];
        const amount = Math.round(toNumber(row[c + 1]));
        if (toName && amount > 0) {
          transfers.push({ from: fromName, to: toName, amount });
        }
      }
    }
  }

  const totalExpense = expenses.reduce((sum, item) => sum + item.amount, 0);
  const memberCount = members.length || sheetMemberHeaders.length;

  return {
    spreadsheetId,
    members,
    memberOrder: sheetMemberHeaders,
    expenses,
    transfers,
    summary: {
      totalExpense,
      transactionCount: expenses.length,
      memberCount,
      averagePerPerson: memberCount > 0 ? Math.round(totalExpense / memberCount) : 0,
    },
    syncedAt: new Date().toISOString(),
  };
}

function todayDdMmYyyy(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const authHeader = req.headers.get('Authorization') ?? '';

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: senderId, error: memberErr } = await userClient.rpc('current_member_id');
    if (memberErr || !senderId) {
      return jsonResponse({ code: 'UNAUTHORIZED', error: 'Unauthorized member.' }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'list');
    const spreadsheetId = String(body.spreadsheetId || '').trim();

    if (!SPREADSHEET_ID_RE.test(spreadsheetId)) {
      return jsonResponse({ code: 'INVALID_SPREADSHEET_ID', error: 'Invalid Google Spreadsheet ID.' }, 400);
    }

    const token = await getGoogleAccessToken();

    if (action === 'list') {
      const ledger = await fetchLedger(token, spreadsheetId);
      return jsonResponse(ledger, 200);
    }

    if (action === 'add') {
      const description = toCellText(body.description);
      const amount = Number(body.amount);
      const paidBy = toCellText(body.paidBy);
      const date = toCellText(body.date) || todayDdMmYyyy();
      const splitMembers: string[] = Array.isArray(body.splitMembers)
        ? body.splitMembers.map(toCellText).filter(Boolean)
        : [];

      if (!description) {
        return jsonResponse({ code: 'VALIDATION_ERROR', error: 'Description is required.' }, 400);
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        return jsonResponse({ code: 'VALIDATION_ERROR', error: 'Amount must be greater than 0.' }, 400);
      }
      if (!paidBy) {
        return jsonResponse({ code: 'VALIDATION_ERROR', error: 'Paid By member is required.' }, 400);
      }
      if (splitMembers.length === 0) {
        return jsonResponse({ code: 'VALIDATION_ERROR', error: 'Select at least one member to split.' }, 400);
      }

      const params = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
      params.append('ranges', "'Thanh toán'!B3:B9");
      params.append('ranges', "'Sao kê'!B4:E202");

      const checkUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${params.toString()}`;
      const checkData = await sheetsFetch(token, checkUrl);

      const memberNames = (checkData?.valueRanges?.[0]?.values ?? [])
        .map((r: unknown[]) => toCellText(r[0]))
        .filter(Boolean);
      const existingRows: unknown[][] = checkData?.valueRanges?.[1]?.values ?? [];

      let targetRow = -1;
      for (let i = 0; i < 199; i += 1) {
        const row = existingRows[i] ?? [];
        const existingDesc = toCellText(row[1]);
        const existingAmount = toNumber(row[2]);
        if (!existingDesc && existingAmount === 0) {
          targetRow = i + 4;
          break;
        }
      }

      if (targetRow === -1) {
        return jsonResponse(
          { code: 'SHEET_FULL', error: 'All 199 formula rows in Sao kê (4..202) are occupied.' },
          409,
        );
      }

      const splitSet = new Set(splitMembers);
      const markers = memberNames.map((name: string) => (splitSet.has(name) ? '' : 'x'));
      const writeRange = `'Sao kê'!B${targetRow}:L${targetRow}`;
      const writeUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`;

      await sheetsFetch(token, writeUrl, {
        method: 'PUT',
        body: JSON.stringify({
          range: writeRange,
          majorDimension: 'ROWS',
          values: [[date, description, Math.round(amount), paidBy, ...markers]],
        }),
      });

      const ledger = await fetchLedger(token, spreadsheetId);
      return jsonResponse(ledger, 200);
    }

    if (action === 'delete') {
      const rowNumber = Number(body.rowNumber);
      if (!Number.isInteger(rowNumber) || rowNumber < 4 || rowNumber > 202) {
        return jsonResponse({ code: 'VALIDATION_ERROR', error: 'Invalid expense rowNumber (must be 4..202).' }, 400);
      }

      const clearRange = `'Sao kê'!B${rowNumber}:L${rowNumber}`;
      const clearUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(clearRange)}:clear`;
      await sheetsFetch(token, clearUrl, { method: 'POST', body: '{}' });

      const ledger = await fetchLedger(token, spreadsheetId);
      return jsonResponse(ledger, 200);
    }

    if (action === 'toggleSettled') {
      const memberRowNumber = Number(body.memberRowNumber);
      const settled = Boolean(body.settled);
      if (!Number.isInteger(memberRowNumber) || memberRowNumber < 3 || memberRowNumber > 9) {
        return jsonResponse({ code: 'VALIDATION_ERROR', error: 'Invalid memberRowNumber (must be 3..9).' }, 400);
      }

      const writeRange = `'Thanh toán'!G${memberRowNumber}`;
      const writeUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`;
      await sheetsFetch(token, writeUrl, {
        method: 'PUT',
        body: JSON.stringify({
          range: writeRange,
          majorDimension: 'ROWS',
          values: [[settled ? 'Rồi' : 'Chưa']],
        }),
      });

      const ledger = await fetchLedger(token, spreadsheetId);
      return jsonResponse(ledger, 200);
    }

    return jsonResponse({ code: 'INVALID_ACTION', error: `Unsupported action: ${action}` }, 400);
  } catch (err: unknown) {
    const typed = err as Error & { code?: string; status?: number };
    const status = typed?.status || 500;
    return jsonResponse(
      {
        code: typed?.code || 'INTERNAL_ERROR',
        error: typed?.message || 'Unknown error',
      },
      status,
    );
  }
});
