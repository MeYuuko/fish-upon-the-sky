import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import '../styles/12-expense-tracker.css';
import { googleClientId, hasGoogleOAuth } from '../auth/auth-config.js';
import { GOOGLE_SHEETS_SCOPE, requestGoogleOAuthToken } from '../auth/google-auth.js';
import {
  addSheetExpense,
  computePaidByMember,
  deleteSheetExpense,
  fetchSheetExpenses,
  filterExpenses,
  formatVnd,
  toggleMemberSettled,
} from '../data/sheetExpensesApi.js';

const DEFAULT_MEMBERS = ['Quốc Anh', 'Quỳnh', 'Yuuko', 'Hằng', 'Diễm', 'Thư', 'Thiên'];
const SHEETS_TOKEN_STORAGE_KEY = 'fish-sheets-oauth-token';

function readStoredSheetsToken() {
  try {
    const raw = sessionStorage.getItem(SHEETS_TOKEN_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw);
    if (parsed?.accessToken && Number(parsed.expiresAt) > Date.now() + 30_000) {
      return parsed.accessToken;
    }
    sessionStorage.removeItem(SHEETS_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return '';
}

function writeStoredSheetsToken(accessToken, expiresAt) {
  try {
    if (!accessToken) {
      sessionStorage.removeItem(SHEETS_TOKEN_STORAGE_KEY);
    } else {
      sessionStorage.setItem(
        SHEETS_TOKEN_STORAGE_KEY,
        JSON.stringify({ accessToken, expiresAt }),
      );
    }
  } catch {
    // Ignore storage errors
  }
}

function todayIsoDate() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function TrackerIcon({ name, size = 16, className = '' }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    className,
    'aria-hidden': 'true',
  };
  const paths = {
    plus: <path d="M12 5v14M5 12h14" />,
    minus: <path d="M5 12h14" />,
    wallet: <><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M3 10h18" /><circle cx="16.5" cy="14" r="1" /></>,
    receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    trash: <><path d="M4 7h16" /><path d="M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}

export default function GroupExpenseTracker({
  client,
  spreadsheetId,
  currentMemberName = '',
  currentUserEmail = '',
  googleSheetsToken = '',
}) {
  const reduceMotion = useReducedMotion();
  const [sheetsToken, setSheetsToken] = useState(() => googleSheetsToken || readStoredSheetsToken());
  const [needsReauth, setNeedsReauth] = useState(false);
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const silentAttemptedRef = useRef(false);
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyRow, setBusyRow] = useState(null);
  const [errorState, setErrorState] = useState(null);
  const [actionError, setActionError] = useState('');

  const [showQuickAdd, setShowQuickAdd] = useState(true);
  const [subTab, setSubTab] = useState('transactions');
  const [searchQuery, setSearchQuery] = useState('');
  const [payerFilter, setPayerFilter] = useState('ALL');
  const [confirmDeleteRow, setConfirmDeleteRow] = useState(null);

  // Quick Add form state
  const [date, setDate] = useState(todayIsoDate);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('');
  const [splitMembers, setSplitMembers] = useState(DEFAULT_MEMBERS);

  const memberOrder = useMemo(() => {
    if (ledger?.memberOrder?.length) return ledger.memberOrder;
    if (ledger?.members?.length) return ledger.members.map((m) => m.name);
    return DEFAULT_MEMBERS;
  }, [ledger]);

  useEffect(() => {
    setSplitMembers((prev) => {
      const valid = prev.filter((name) => memberOrder.includes(name));
      return valid.length > 0 ? valid : memberOrder;
    });
    setPaidBy((prev) => {
      if (prev && memberOrder.includes(prev)) return prev;
      const matched = memberOrder.find(
        (m) => m.toLowerCase() === String(currentMemberName || '').trim().toLowerCase(),
      );
      return matched || memberOrder[0] || '';
    });
  }, [memberOrder, currentMemberName]);

  const handleTokenError = useCallback((err) => {
    if (err?.code === 'TOKEN_EXPIRED') {
      writeStoredSheetsToken('', 0);
      setSheetsToken('');
    }
  }, []);

  const attemptSilentTokenRefresh = useCallback(async () => {
    if (!hasGoogleOAuth || silentAttemptedRef.current) return '';
    silentAttemptedRef.current = true;
    try {
      const result = await requestGoogleOAuthToken({
        clientId: googleClientId,
        scope: GOOGLE_SHEETS_SCOPE,
        prompt: 'none',
        hint: currentUserEmail,
      });
      if (result?.accessToken) {
        writeStoredSheetsToken(result.accessToken, result.expiresAt);
        setSheetsToken(result.accessToken);
        setNeedsReauth(false);
        return result.accessToken;
      }
    } catch {
      // Browser requires user gesture or consent
    }
    return '';
  }, [currentUserEmail]);

  const loadLedger = useCallback(async (overrideToken = null) => {
    if (!spreadsheetId) return;
    const tokenToUse = overrideToken ?? sheetsToken;
    setLoading(true);
    setErrorState(null);
    setActionError('');
    try {
      const data = await fetchSheetExpenses(client, spreadsheetId, { googleToken: tokenToUse });
      setLedger(data);
      setNeedsReauth(false);
    } catch (err) {
      handleTokenError(err);
      const code = err?.code || 'UNKNOWN';
      if ((code === 'NOT_CONFIGURED' || code === 'TOKEN_EXPIRED') && hasGoogleOAuth) {
        const silentToken = await attemptSilentTokenRefresh();
        if (silentToken) {
          try {
            const retried = await fetchSheetExpenses(client, spreadsheetId, { googleToken: silentToken });
            setLedger(retried);
            setNeedsReauth(false);
            return;
          } catch (retryErr) {
            handleTokenError(retryErr);
            setErrorState({
              code: retryErr?.code || 'UNKNOWN',
              message: retryErr?.message || 'Unable to sync with Google Sheets.',
              activationUrl: retryErr?.activationUrl || '',
            });
            return;
          }
        }
        setNeedsReauth(true);
        return;
      }
      setErrorState({
        code,
        message: err?.message || 'Unable to sync with Google Sheets.',
        activationUrl: err?.activationUrl || '',
      });
    } finally {
      setLoading(false);
    }
  }, [client, spreadsheetId, sheetsToken, handleTokenError, attemptSilentTokenRefresh]);

  useEffect(() => {
    if (googleSheetsToken && googleSheetsToken !== sheetsToken) {
      setSheetsToken(googleSheetsToken);
      setNeedsReauth(false);
      silentAttemptedRef.current = false;
    }
  }, [googleSheetsToken, sheetsToken]);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !loading && !saving && !needsReauth && sheetsToken) {
        loadLedger();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [loading, saving, needsReauth, sheetsToken, loadLedger]);

  const handleRefreshGoogleSession = async () => {
    setConnectingGoogle(true);
    setActionError('');
    try {
      const result = await requestGoogleOAuthToken({
        clientId: googleClientId,
        scope: GOOGLE_SHEETS_SCOPE,
        prompt: 'consent',
        hint: currentUserEmail,
      });
      writeStoredSheetsToken(result.accessToken, result.expiresAt);
      setSheetsToken(result.accessToken);
      setNeedsReauth(false);
      silentAttemptedRef.current = false;
      await loadLedger(result.accessToken);
    } catch (err) {
      setActionError(err?.message || 'Không thể làm mới phiên Google.');
    } finally {
      setConnectingGoogle(false);
    }
  };

  const expenses = useMemo(() => ledger?.expenses ?? [], [ledger]);
  const members = useMemo(() => ledger?.members ?? [], [ledger]);
  const transfers = useMemo(() => ledger?.transfers ?? [], [ledger]);

  const paidByTiles = useMemo(
    () => computePaidByMember(expenses, memberOrder),
    [expenses, memberOrder],
  );

  const filteredExpenses = useMemo(
    () => filterExpenses(expenses, { search: searchQuery, payer: payerFilter }),
    [expenses, searchQuery, payerFilter],
  );

  const totalExpense = ledger?.summary?.totalExpense ?? expenses.reduce((s, e) => s + (e.amount || 0), 0);
  const totalCount = ledger?.summary?.transactionCount ?? expenses.length;
  const allSelected = splitMembers.length === memberOrder.length && memberOrder.length > 0;

  const handleToggleSplitMember = (name) => {
    setSplitMembers((prev) =>
      prev.includes(name) ? prev.filter((m) => m !== name) : [...prev, name],
    );
  };

  const handleToggleSelectAll = () => {
    setSplitMembers(allSelected ? [] : [...memberOrder]);
  };

  const handleAddExpense = async (event) => {
    event.preventDefault();
    const numericAmount = Number(amount);
    if (!description.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setActionError('Please enter a description and a valid VND amount.');
      return;
    }
    if (splitMembers.length === 0) {
      setActionError('Select at least one member to split this expense.');
      return;
    }

    setSaving(true);
    setActionError('');
    try {
      const updated = await addSheetExpense(
        client,
        spreadsheetId,
        {
          date,
          description: description.trim(),
          amount: numericAmount,
          paidBy: paidBy || memberOrder[0],
          splitMembers,
        },
        { googleToken: sheetsToken },
      );
      setLedger(updated);
      setDescription('');
      setAmount('');
      setSplitMembers([...memberOrder]);
    } catch (err) {
      handleTokenError(err);
      setActionError(err?.message || 'Failed to save expense to Google Sheets.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (rowNumber) => {
    setBusyRow(rowNumber);
    setActionError('');
    try {
      const updated = await deleteSheetExpense(client, spreadsheetId, rowNumber, {
        googleToken: sheetsToken,
      });
      setLedger(updated);
      setConfirmDeleteRow(null);
    } catch (err) {
      handleTokenError(err);
      setActionError(err?.message || 'Failed to remove expense.');
    } finally {
      setBusyRow(null);
    }
  };

  const handleToggleSettled = async (member) => {
    setBusyRow(member.rowNumber);
    setActionError('');
    try {
      const updated = await toggleMemberSettled(
        client,
        spreadsheetId,
        member.rowNumber,
        !member.settled,
        { googleToken: sheetsToken },
      );
      setLedger(updated);
    } catch (err) {
      handleTokenError(err);
      setActionError(err?.message || 'Failed to update settlement status.');
    } finally {
      setBusyRow(null);
    }
  };

  const handleFilterTileClick = (memberName) => {
    setPayerFilter((prev) => (prev === memberName ? 'ALL' : memberName));
  };

  return (
    <div className="gex-root">
      {/* Header */}
      <div className="gex-header">
        <div className="gex-header-copy">
          <p className="gex-kicker">
            GROUP EXPENSE LEDGER • {memberOrder.length} MEMBERS
            {loading && <span className="gex-syncing-pill"> · Syncing…</span>}
          </p>
          <h3 className="gex-title">Group Travel Expense Tracker</h3>
        </div>
        <div className="gex-header-actions">
          <button
            type="button"
            className="gex-toggle-add-btn"
            onClick={() => setShowQuickAdd((v) => !v)}
          >
            <TrackerIcon name={showQuickAdd ? 'minus' : 'plus'} size={15} />
            <span>{showQuickAdd ? 'Hide Quick Add' : 'Quick Add'}</span>
          </button>
        </div>
      </div>

      {/* Compact 1-line fallback notice only when silent refresh needs user gesture or on error */}
      {(needsReauth || errorState) && (
        <div className="gex-inline-notice" role="status">
          <span>
            {needsReauth
              ? 'Phiên Google Sheets cần làm mới để đồng bộ.'
              : errorState?.code === 'API_NOT_ENABLED'
                ? 'Google Sheets API chưa được bật trên Google Cloud Project.'
                : errorState?.code === 'SCOPE_INSUFFICIENT'
                  ? 'Phiên Google chưa có quyền Google Sheets.'
                  : errorState?.code === 'PERMISSION_DENIED'
                    ? `Không thể ghi Google Sheet: ${errorState.message}`
                    : errorState?.message || 'Không thể đồng bộ Google Sheets.'}
          </span>
          {errorState?.code === 'API_NOT_ENABLED' && errorState?.activationUrl ? (
            <a
              className="gex-inline-notice-btn"
              href={errorState.activationUrl}
              target="_blank"
              rel="noreferrer"
            >
              Bật Google Sheets API →
            </a>
          ) : (
            hasGoogleOAuth &&
            (needsReauth ||
              errorState?.code === 'SCOPE_INSUFFICIENT' ||
              errorState?.code === 'PERMISSION_DENIED' ||
              errorState?.code === 'TOKEN_EXPIRED') && (
              <button
                type="button"
                className="gex-inline-notice-btn"
                onClick={handleRefreshGoogleSession}
                disabled={connectingGoogle}
              >
                {connectingGoogle
                  ? 'Đang làm mới…'
                  : errorState?.code === 'SCOPE_INSUFFICIENT'
                    ? 'Cấp quyền Google Sheets'
                    : 'Làm mới phiên Google'}
              </button>
            )
          )}
        </div>
      )}

      {/* Top Bento Summary */}
      <div className="gex-bento-grid">
        <div className="gex-card">
          <span className="gex-hud-plus" aria-hidden="true">+</span>
          <div className="gex-card-head">
            <span className="gex-card-label">TOTAL TRIP EXPENSE</span>
            <span className="gex-card-icon"><TrackerIcon name="wallet" size={15} /></span>
          </div>
          <p className="gex-metric">{formatVnd(totalExpense)}</p>
        </div>

        <div className="gex-card">
          <span className="gex-hud-plus" aria-hidden="true">+</span>
          <div className="gex-card-head">
            <span className="gex-card-label">TOTAL TRANSACTIONS</span>
            <span className="gex-card-icon"><TrackerIcon name="receipt" size={15} /></span>
          </div>
          <p className="gex-metric">
            {totalCount}
            <span className="gex-metric-sub">expenses</span>
          </p>
        </div>

        <div className="gex-card gex-bento-members">
          <span className="gex-hud-plus" aria-hidden="true">+</span>
          <div className="gex-card-head">
            <span className="gex-card-label">PAID BY MEMBER (CLICK TO FILTER)</span>
            <span className="gex-card-icon"><TrackerIcon name="users" size={15} /></span>
          </div>
          <div className="gex-member-tiles">
            {paidByTiles.map((tile) => (
              <button
                key={tile.name}
                type="button"
                className={`gex-member-tile${payerFilter === tile.name ? ' is-active' : ''}`}
                onClick={() => handleFilterTileClick(tile.name)}
              >
                <span className="gex-member-tile-name">{tile.name}</span>
                <span className="gex-member-tile-val">{formatVnd(tile.paid)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Collapsible Quick Add Expense */}
      <AnimatePresence initial={false}>
        {showQuickAdd && (
          <motion.form
            className="gex-card gex-add-card"
            onSubmit={handleAddExpense}
            initial={reduceMotion ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <div className="gex-add-head">
              <h4>Quick Add Expense</h4>
              <button
                type="button"
                className="gex-select-all-btn"
                onClick={handleToggleSelectAll}
              >
                <TrackerIcon name="check" size={13} />
                <span>{allSelected ? `Deselect All (${memberOrder.length})` : `Select All (${memberOrder.length})`}</span>
              </button>
            </div>

            <div className="gex-form-grid">
              <label className="gex-field">
                <span>Date (Ngày)</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </label>

              <label className="gex-field">
                <span>Description (Nội dung)</span>
                <input
                  type="text"
                  placeholder="e.g. Seafood dinner"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </label>

              <label className="gex-field">
                <span>Amount (VND)</span>
                <input
                  type="number"
                  min="1"
                  step="1000"
                  placeholder="250000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </label>

              <label className="gex-field">
                <span>Paid By (Người trả)</span>
                <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
                  {memberOrder.map((member) => (
                    <option key={member} value={member}>
                      {member}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="gex-split-row">
              <div className="gex-split-chips" role="group" aria-label="Split between members">
                <span className="gex-split-label">Split between:</span>
                {memberOrder.map((member) => {
                  const selected = splitMembers.includes(member);
                  return (
                    <button
                      key={member}
                      type="button"
                      className={`gex-chip${selected ? ' is-selected' : ''}`}
                      onClick={() => handleToggleSplitMember(member)}
                      aria-pressed={selected}
                    >
                      {selected && <TrackerIcon name="check" size={13} />}
                      <span>{member}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                className="gex-save-btn"
                disabled={saving || needsReauth || Boolean(errorState) || !description.trim() || Number(amount) <= 0 || splitMembers.length === 0}
              >
                <TrackerIcon name="plus" size={15} />
                <span>{saving ? 'Saving…' : 'Save Expense'}</span>
              </button>
            </div>

            {actionError && <p className="vault-field-error">{actionError}</p>}
          </motion.form>
        )}
      </AnimatePresence>

      {/* Sub-view Switcher */}
      <div className="gex-controls-bar">
        <div className="gex-subtabs" role="tablist" aria-label="Expense tracker sections">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'transactions'}
            className={`gex-subtab-btn${subTab === 'transactions' ? ' is-active' : ''}`}
            onClick={() => setSubTab('transactions')}
          >
            Transactions ({filteredExpenses.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'settlement'}
            className={`gex-subtab-btn${subTab === 'settlement' ? ' is-active' : ''}`}
            onClick={() => setSubTab('settlement')}
          >
            Settlement (Thanh toán)
          </button>
        </div>
      </div>

      {subTab === 'transactions' ? (
        <>
          <div className="gex-card gex-search-bar">
            <div className="gex-search-wrap">
              <TrackerIcon name="search" size={15} />
              <input
                type="search"
                className="gex-search-input"
                placeholder="Search expenses..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search expenses"
              />
            </div>
            <div className="gex-payer-filter">
              <label htmlFor="gex-payer-select">Payer:</label>
              <select
                id="gex-payer-select"
                className="gex-filter-select"
                value={payerFilter}
                onChange={(e) => setPayerFilter(e.target.value)}
              >
                <option value="ALL">All Members ({memberOrder.length})</option>
                {memberOrder.map((member) => (
                  <option key={member} value={member}>
                    {member}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="gex-card gex-list-card">
            <div className="gex-list-head">
              <h4>EXPENSE TRANSACTIONS ({filteredExpenses.length})</h4>
            </div>

            {filteredExpenses.length === 0 ? (
              <div className="gex-empty">
                <strong>{expenses.length === 0 ? 'No expenses recorded yet' : 'No matching expenses'}</strong>
                <p>
                  {expenses.length === 0
                    ? 'Use the Quick Add Expense form above to log your first group expense.'
                    : 'Try clearing your search or payer filter.'}
                </p>
              </div>
            ) : (
              <div className="gex-tx-list">
                {filteredExpenses.map((item) => {
                  const isConfirming = confirmDeleteRow === item.rowNumber;
                  const isBusy = busyRow === item.rowNumber;
                  const splitSummary =
                    item.excludedMembers?.length > 0
                      ? `Split ${item.splitCount}/${memberOrder.length} · Excl: ${item.excludedMembers.join(', ')}`
                      : `Split ${item.splitCount}/${memberOrder.length}`;

                  return (
                    <div key={item.rowNumber} className="gex-tx-row">
                      <span className="gex-tx-date">{item.date || '—'}</span>
                      <div className="gex-tx-desc">
                        <strong>{item.description}</strong>
                        <span className="gex-tx-split-meta">{splitSummary}</span>
                      </div>
                      <span className="gex-tx-payer">{item.paidBy || '—'}</span>
                      <div className="gex-tx-amounts">
                        <strong>{formatVnd(item.amount)}</strong>
                        <span>{formatVnd(item.perPerson)} / person</span>
                      </div>
                      <div className="gex-tx-actions">
                        {isConfirming ? (
                          <>
                            <button
                              type="button"
                              className="gex-del-btn is-confirm"
                              disabled={isBusy}
                              onClick={() => handleDeleteExpense(item.rowNumber)}
                            >
                              {isBusy ? '…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              className="gex-del-btn"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteRow(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="gex-del-btn"
                            aria-label={`Delete ${item.description}`}
                            onClick={() => setConfirmDeleteRow(item.rowNumber)}
                          >
                            <TrackerIcon name="trash" size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="gex-settlement-grid">
          <div className="gex-card">
            <span className="gex-hud-plus" aria-hidden="true">+</span>
            <div className="gex-list-head">
              <h4>MEMBER BALANCE (THANH TOÁN)</h4>
            </div>
            {members.length === 0 ? (
              <div className="gex-empty">
                <strong>No settlement rows loaded</strong>
                <p>Sync with Google Sheets to inspect member balances.</p>
              </div>
            ) : (
              <div className="gex-settle-list">
                {members.map((member) => {
                  const balanceClass =
                    member.balance > 0 ? 'gex-pos' : member.balance < 0 ? 'gex-neg' : '';
                  const isBusy = busyRow === member.rowNumber;
                  return (
                    <div key={member.rowNumber} className="gex-settle-row">
                      <div className="gex-settle-name">
                        <strong>{member.name}</strong>
                        <span>{member.status}</span>
                      </div>
                      <div className="gex-settle-col">
                        <small>Đã trả</small>
                        <strong>{formatVnd(member.paid)}</strong>
                      </div>
                      <div className="gex-settle-col">
                        <small>Phải chịu</small>
                        <strong>{formatVnd(member.owed)}</strong>
                      </div>
                      <div className="gex-settle-col">
                        <small>Chênh lệch</small>
                        <strong className={balanceClass}>{formatVnd(member.balance)}</strong>
                      </div>
                      <button
                        type="button"
                        className={`gex-settled-btn${member.settled ? ' is-done' : ''}`}
                        disabled={isBusy}
                        onClick={() => handleToggleSettled(member)}
                      >
                        {isBusy ? 'Saving…' : member.settled ? 'Rồi ✓' : 'Chưa'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="gex-card">
            <span className="gex-hud-plus" aria-hidden="true">+</span>
            <div className="gex-list-head">
              <h4>AI CHUYỂN CHO AI</h4>
            </div>
            {transfers.length === 0 ? (
              <div className="gex-empty">
                <strong>All balanced</strong>
                <p>No transfers needed right now.</p>
              </div>
            ) : (
              <div className="gex-settle-list">
                {transfers.map((tx, idx) => (
                  <div key={`${tx.from}-${tx.to}-${idx}`} className="gex-transfer-item">
                    <span className="gex-transfer-route">
                      {tx.from} → {tx.to}
                    </span>
                    <strong className="gex-transfer-amount">{formatVnd(tx.amount)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
