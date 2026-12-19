import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addSheetExpense,
  computePaidByMember,
  extractSpreadsheetId,
  fetchSheetExpenses,
  filterExpenses,
  formatDateForSheet,
  formatVnd,
} from '../sheetExpensesApi.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sheetExpensesApi helpers', () => {
  it('extracts Google Spreadsheet ID from edit and preview URLs', () => {
    expect(
      extractSpreadsheetId(
        'https://docs.google.com/spreadsheets/d/1tnBXi_NwVjaZSpUTTzkRLcJ6bJMk9vfTiZGuwZLVzr0/edit?usp=sharing',
      ),
    ).toBe('1tnBXi_NwVjaZSpUTTzkRLcJ6bJMk9vfTiZGuwZLVzr0');
    expect(extractSpreadsheetId('https://airtable.com/shr123')).toBeNull();
    expect(extractSpreadsheetId('not-a-url')).toBeNull();
  });

  it('formats VND amounts cleanly', () => {
    expect(formatVnd(0)).toBe('0 ₫');
    expect(formatVnd(150000)).toBe('150.000 ₫');
    expect(formatVnd(-50000)).toBe('-50.000 ₫');
    expect(formatVnd('invalid')).toBe('0 ₫');
  });

  it('converts ISO YYYY-MM-DD dates to DD/MM/YYYY for Sao ke', () => {
    expect(formatDateForSheet('2026-12-16')).toBe('16/12/2026');
    expect(formatDateForSheet('16/12/2026')).toBe('16/12/2026');
  });

  it('filters expenses by search query and payer', () => {
    const sample = [
      { description: 'Seafood dinner', paidBy: 'Quốc Anh', date: '16/12/2026' },
      { description: 'Grab to pier', paidBy: 'Quỳnh', date: '17/12/2026' },
    ];
    expect(filterExpenses(sample, { search: 'seafood', payer: 'ALL' })).toHaveLength(1);
    expect(filterExpenses(sample, { search: '', payer: 'Quỳnh' })).toHaveLength(1);
    expect(filterExpenses(sample, { search: 'seafood', payer: 'Quỳnh' })).toHaveLength(0);
  });

  it('computes paid totals per member in order', () => {
    const members = ['Quốc Anh', 'Quỳnh', 'Yuuko'];
    const expenses = [
      { paidBy: 'Quốc Anh', amount: 200000 },
      { paidBy: 'Quốc Anh', amount: 50000 },
      { paidBy: 'Yuuko', amount: 100000 },
    ];
    expect(computePaidByMember(expenses, members)).toEqual([
      { name: 'Quốc Anh', paid: 250000 },
      { name: 'Quỳnh', paid: 0 },
      { name: 'Yuuko', paid: 100000 },
    ]);
  });
});

describe('sheetExpensesApi Edge Function calls', () => {
  it('invokes sheet-expenses with list action', async () => {
    const mockPayload = { summary: { totalExpense: 100000 }, expenses: [] };
    const client = {
      functions: {
        invoke: vi.fn().mockResolvedValue({ data: mockPayload, error: null }),
      },
    };
    const res = await fetchSheetExpenses(client, '1tnBXi_NwVjaZSpUTTzkRLcJ6bJMk9vfTiZGuwZLVzr0');
    expect(res).toEqual(mockPayload);
    expect(client.functions.invoke).toHaveBeenCalledWith('sheet-expenses', {
      body: { action: 'list', spreadsheetId: '1tnBXi_NwVjaZSpUTTzkRLcJ6bJMk9vfTiZGuwZLVzr0' },
    });
  });

  it('formats date and invokes add action', async () => {
    const client = {
      functions: {
        invoke: vi.fn().mockResolvedValue({ data: { expenses: [] }, error: null }),
      },
    };
    await addSheetExpense(client, 'sheet123456789012345', {
      date: '2026-12-16',
      description: 'Bánh căn',
      amount: 140000,
      paidBy: 'Hằng',
      splitMembers: ['Hằng', 'Diễm'],
    });
    expect(client.functions.invoke).toHaveBeenCalledWith('sheet-expenses', {
      body: {
        action: 'add',
        spreadsheetId: 'sheet123456789012345',
        date: '16/12/2026',
        description: 'Bánh căn',
        amount: 140000,
        paidBy: 'Hằng',
        splitMembers: ['Hằng', 'Diễm'],
      },
    });
  });

  it('maps GOOGLE_SERVICE_ACCOUNT_NOT_CONFIGURED to NOT_CONFIGURED', async () => {
    const client = {
      functions: {
        invoke: vi.fn().mockResolvedValue({
          data: null,
          error: {
            message: 'Edge Function returned non-2xx',
            context: {
              status: 503,
              json: async () => ({
                code: 'GOOGLE_SERVICE_ACCOUNT_NOT_CONFIGURED',
                error: 'Missing secret',
              }),
            },
          },
        }),
      },
    };
    await expect(fetchSheetExpenses(client, 'sheet123456789012345')).rejects.toMatchObject({
      code: 'NOT_CONFIGURED',
      message: 'Missing secret',
    });
  });
});

describe('sheetExpensesApi direct Google OAuth REST calls', () => {
  const sampleBatchGet = {
    valueRanges: [
      {
        values: [
          ['Quốc Anh', 200000, 100000, 100000, 'Được nhận lại', 'Chưa'],
          ['Quỳnh', 0, 100000, -100000, 'Cần chuyển khoản', 'Chưa'],
        ],
      },
      {
        values: [
          ['', 'Quốc Anh', 'Quỳnh'],
          ['Quốc Anh', 0, 0],
          ['Quỳnh', 100000, 0],
        ],
      },
      {
        values: [
          ['STT', 'Ngày', 'Nội dung', 'Số tiền', 'Người trả', 'Quốc Anh', 'Quỳnh'],
          [1, '16/12/2026', 'Seafood', 200000, 'Quốc Anh', '', '', '', '', '', '', '', 2, 100000],
        ],
      },
    ],
  };

  it('fetches and parses ledger directly via Google Sheets REST API when googleToken is provided', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleBatchGet,
    });
    vi.stubGlobal('fetch', fetchMock);

    const ledger = await fetchSheetExpenses(null, 'sheet123456789012345', {
      googleToken: 'ya29.test-token',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer ya29.test-token');
    expect(ledger.summary.totalExpense).toBe(200000);
    expect(ledger.expenses).toHaveLength(1);
    expect(ledger.transfers).toEqual([{ from: 'Quỳnh', to: 'Quốc Anh', amount: 100000 }]);
  });

  it('writes only B{row}:L{row} on direct add to preserve formula columns A, M, N', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          valueRanges: [
            { values: [['Quốc Anh'], ['Quỳnh']] },
            { values: [['16/12/2026', 'Existing', 50000, 'Quốc Anh']] },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => sampleBatchGet,
      });
    vi.stubGlobal('fetch', fetchMock);

    await addSheetExpense(
      null,
      'sheet123456789012345',
      {
        date: '2026-12-16',
        description: 'Coffee',
        amount: 80000,
        paidBy: 'Quỳnh',
        splitMembers: ['Quốc Anh'],
      },
      { googleToken: 'ya29.test-token' },
    );

    expect(fetchMock).toHaveBeenCalledTimes(3);
    const putCall = fetchMock.mock.calls[1];
    expect(putCall[0]).toContain(encodeURIComponent("'Sao kê'!B5:L5"));
    expect(putCall[1].method).toBe('PUT');
    expect(JSON.parse(putCall[1].body).values).toEqual([
      ['16/12/2026', 'Coffee', 80000, 'Quỳnh', '', 'x'],
    ]);
  });

  it('classifies HTTP 403 SERVICE_DISABLED as API_NOT_ENABLED with activationUrl', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({
        error: {
          message:
            'Google Sheets API has not been used in project 391713940975 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/sheets.googleapis.com/overview?project=391713940975 then retry.',
          details: [{ reason: 'SERVICE_DISABLED' }],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchSheetExpenses(null, 'sheet123456789012345', { googleToken: 'ya29.test' }),
    ).rejects.toMatchObject({
      code: 'API_NOT_ENABLED',
      activationUrl:
        'https://console.developers.google.com/apis/api/sheets.googleapis.com/overview?project=391713940975',
    });
  });

  it('classifies HTTP 403 insufficient scopes as SCOPE_INSUFFICIENT', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({
        error: {
          message: 'Request had insufficient authentication scopes.',
          details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      fetchSheetExpenses(null, 'sheet123456789012345', { googleToken: 'ya29.test' }),
    ).rejects.toMatchObject({
      code: 'SCOPE_INSUFFICIENT',
    });
  });
});
