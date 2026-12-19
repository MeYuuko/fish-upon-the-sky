const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export function extractSpreadsheetId(rawUrl) {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname.includes('docs.google.com') || !parsed.pathname.includes('/spreadsheets/')) {
      return null;
    }
    const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function formatVnd(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0 ₫';
  const rounded = Math.round(num);
  return `${new Intl.NumberFormat('vi-VN').format(rounded)} ₫`;
}

export function formatDateForSheet(isoDate) {
  const raw = (isoDate || '').trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  if (raw) return raw;
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${now.getFullYear()}`;
}

export function filterExpenses(expenses = [], { search = '', payer = 'ALL' } = {}) {
  const needle = search.trim().toLowerCase();
  return expenses.filter((item) => {
    if (payer && payer !== 'ALL' && item.paidBy !== payer) {
      return false;
    }
    if (!needle) return true;
    const haystack = `${item.description || ''} ${item.paidBy || ''} ${item.date || ''}`.toLowerCase();
    return haystack.includes(needle);
  });
}

export function computePaidByMember(expenses = [], members = []) {
  const totals = new Map();
  members.forEach((m) => {
    const name = typeof m === 'string' ? m : m?.name;
    if (name) totals.set(name, 0);
  });

  expenses.forEach((item) => {
    if (!item?.paidBy) return;
    totals.set(item.paidBy, (totals.get(item.paidBy) || 0) + (Number(item.amount) || 0));
  });

  return Array.from(totals.entries()).map(([name, paid]) => ({ name, paid }));
}

function toNumber(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^\d.-]/g, '');
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

function toCellText(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

async function sheetsRestFetch(googleToken, url, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${googleToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiMessage = data?.error?.message || `Google Sheets API error (${res.status})`;
    const err = new Error(apiMessage);
    if (res.status === 401) {
      err.code = 'TOKEN_EXPIRED';
    } else if (res.status === 403) {
      const details = Array.isArray(data?.error?.details) ? data.error.details : [];
      const reasons = details.map((d) => d?.reason).filter(Boolean);
      const isDisabled =
        reasons.includes('SERVICE_DISABLED') ||
        /has not been used in project|is disabled/i.test(apiMessage);
      const isScopeInsufficient =
        reasons.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT') ||
        /insufficient authentication scopes/i.test(apiMessage);

      if (isDisabled) {
        err.code = 'API_NOT_ENABLED';
        const urlMatch = apiMessage.match(/https:\/\/console\.[a-zA-Z0-9./?=_&-]+/);
        err.activationUrl = urlMatch
          ? urlMatch[0]
          : 'https://console.cloud.google.com/apis/library/sheets.googleapis.com';
      } else if (isScopeInsufficient) {
        err.code = 'SCOPE_INSUFFICIENT';
      } else {
        err.code = 'PERMISSION_DENIED';
      }
    } else if (res.status === 404) {
      err.code = 'SHEET_NOT_FOUND';
    } else {
      err.code = 'UNKNOWN';
    }
    throw err;
  }
  return data;
}

function parseLedgerFromBatchGet(spreadsheetId, data) {
  const valueRanges = data?.valueRanges ?? [];
  const memberRows = valueRanges[0]?.values ?? [];
  const transferRows = valueRanges[1]?.values ?? [];
  const expenseGrid = valueRanges[2]?.values ?? [];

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
    .filter(Boolean);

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

    const excludedMembers = [];
    const splitMembers = [];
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

  const transfers = [];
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

async function fetchLedgerDirect(googleToken, spreadsheetId) {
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
  const data = await sheetsRestFetch(googleToken, batchUrl);
  return parseLedgerFromBatchGet(spreadsheetId, data);
}

async function addExpenseDirect(googleToken, spreadsheetId, expense) {
  const params = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
  params.append('ranges', "'Thanh toán'!B3:B9");
  params.append('ranges', "'Sao kê'!B4:E202");

  const checkUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${params.toString()}`;
  const checkData = await sheetsRestFetch(googleToken, checkUrl);

  const memberNames = (checkData?.valueRanges?.[0]?.values ?? [])
    .map((r) => toCellText(r[0]))
    .filter(Boolean);
  const existingRows = checkData?.valueRanges?.[1]?.values ?? [];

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
    const err = new Error('All 199 formula rows in Sao kê (4..202) are occupied.');
    err.code = 'SHEET_FULL';
    throw err;
  }

  const splitSet = new Set(expense.splitMembers || []);
  const markers = memberNames.map((name) => (splitSet.has(name) ? '' : 'x'));
  const writeRange = `'Sao kê'!B${targetRow}:L${targetRow}`;
  const writeUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`;

  await sheetsRestFetch(googleToken, writeUrl, {
    method: 'PUT',
    body: JSON.stringify({
      range: writeRange,
      majorDimension: 'ROWS',
      values: [[
        formatDateForSheet(expense.date),
        String(expense.description || '').trim(),
        Math.round(Number(expense.amount)),
        expense.paidBy,
        ...markers,
      ]],
    }),
  });

  return fetchLedgerDirect(googleToken, spreadsheetId);
}

async function deleteExpenseDirect(googleToken, spreadsheetId, rowNumber) {
  const clearRange = `'Sao kê'!B${rowNumber}:L${rowNumber}`;
  const clearUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(clearRange)}:clear`;
  await sheetsRestFetch(googleToken, clearUrl, { method: 'POST', body: '{}' });
  return fetchLedgerDirect(googleToken, spreadsheetId);
}

async function toggleSettledDirect(googleToken, spreadsheetId, memberRowNumber, settled) {
  const writeRange = `'Thanh toán'!G${memberRowNumber}`;
  const writeUrl = `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`;
  await sheetsRestFetch(googleToken, writeUrl, {
    method: 'PUT',
    body: JSON.stringify({
      range: writeRange,
      majorDimension: 'ROWS',
      values: [[settled ? 'Rồi' : 'Chưa']],
    }),
  });
  return fetchLedgerDirect(googleToken, spreadsheetId);
}

function mapErrorCode(rawCode, status, message) {
  if (rawCode === 'GOOGLE_SERVICE_ACCOUNT_NOT_CONFIGURED') return 'NOT_CONFIGURED';
  if (rawCode === 'UNAUTHORIZED' || status === 401) return 'UNAUTHORIZED';
  if (rawCode === 'SHEET_PERMISSION_DENIED' || status === 403) return 'PERMISSION_DENIED';
  if (status === 404 || /not found|failed to send a request/i.test(message || '')) return 'NOT_CONFIGURED';
  return rawCode || 'UNKNOWN';
}

async function invokeSheetExpenses(client, body) {
  if (!client || typeof client.functions?.invoke !== 'function') {
    const err = new Error('Supabase client is not ready for Google Sheets sync.');
    err.code = 'NOT_CONFIGURED';
    throw err;
  }

  const { data, error } = await client.functions.invoke('sheet-expenses', { body });

  if (error) {
    let parsedPayload = null;
    const status = error?.context?.status;
    if (error?.context && typeof error.context.json === 'function') {
      try {
        parsedPayload = await error.context.json();
      } catch {
        parsedPayload = null;
      }
    }
    const message = parsedPayload?.error || error.message || 'Failed to sync with Google Sheets.';
    const err = new Error(message);
    err.code = mapErrorCode(parsedPayload?.code, status, message);
    throw err;
  }

  if (data?.error) {
    const err = new Error(data.error);
    err.code = mapErrorCode(data.code, 500, data.error);
    throw err;
  }

  return data;
}

export function fetchSheetExpenses(client, spreadsheetId, options = {}) {
  if (options?.googleToken) {
    return fetchLedgerDirect(options.googleToken, spreadsheetId);
  }
  return invokeSheetExpenses(client, { action: 'list', spreadsheetId });
}

export function addSheetExpense(client, spreadsheetId, expense, options = {}) {
  if (options?.googleToken) {
    return addExpenseDirect(options.googleToken, spreadsheetId, expense);
  }
  return invokeSheetExpenses(client, {
    action: 'add',
    spreadsheetId,
    date: formatDateForSheet(expense.date),
    description: expense.description,
    amount: Number(expense.amount),
    paidBy: expense.paidBy,
    splitMembers: expense.splitMembers,
  });
}

export function deleteSheetExpense(client, spreadsheetId, rowNumber, options = {}) {
  if (options?.googleToken) {
    return deleteExpenseDirect(options.googleToken, spreadsheetId, rowNumber);
  }
  return invokeSheetExpenses(client, {
    action: 'delete',
    spreadsheetId,
    rowNumber,
  });
}

export function toggleMemberSettled(client, spreadsheetId, memberRowNumber, settled, options = {}) {
  if (options?.googleToken) {
    return toggleSettledDirect(options.googleToken, spreadsheetId, memberRowNumber, settled);
  }
  return invokeSheetExpenses(client, {
    action: 'toggleSettled',
    spreadsheetId,
    memberRowNumber,
    settled,
  });
}
