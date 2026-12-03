import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { Bot, FileText, Image as ImageIcon, MessageSquare, RefreshCw } from 'lucide-react';
import { API_BASE } from '../lib/apiBase';
import { TemplateStatusPill } from './TemplateLogPanel';
import { LOG_STYLES, logColor } from '../lib/templateLogStatus';

const MAX_ROWS = 100;

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'template', label: 'Templates' },
  { id: 'chat', label: 'Chat messages' },
  { id: 'failed', label: 'Failed' }
];

// A message that just arrived on the live socket (before the server has rendered the template text).
function entryFromMessage(message) {
  const isTemplate = Boolean(message.templateName) || /^\[Template: /.test(message.text || '');
  const hasMedia = Boolean(message.mediaId);

  return {
    id: String(message._id || message.waMessageId),
    waMessageId: message.waMessageId || '',
    waId: String(message.waId),
    contactName: message.contactName || '',
    kind: isTemplate ? 'template' : hasMedia ? 'media' : 'text',
    mediaType: hasMedia ? message.type : '',
    templateName: message.templateName || '',
    campaignName: message.campaignName || '',
    sentBy: message.sentBy || '',
    summary: hasMedia ? message.caption || message.fileName || `[${message.type}]` : message.text || '',
    status: message.status || 'sent',
    error: message.errorMessage || '',
    at: message.timestamp || new Date().toISOString()
  };
}

function formatClock(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { time: '', day: '' };
  const today = new Date().toDateString() === date.toDateString();
  return {
    time: date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    day: today ? 'Today' : date.toLocaleDateString([], { day: '2-digit', month: 'short' })
  };
}

function kindBadge(entry) {
  if (entry.kind === 'template') return { Icon: FileText, label: `Template: ${entry.templateName || 'unknown'}`, cls: 'bg-violet-50 text-violet-700' };
  if (entry.kind === 'media') return { Icon: ImageIcon, label: entry.mediaType ? entry.mediaType.charAt(0).toUpperCase() + entry.mediaType.slice(1) : 'Media', cls: 'bg-sky-50 text-sky-700' };
  if (entry.sentBy === 'bot') return { Icon: Bot, label: 'Bot reply', cls: 'bg-amber-50 text-amber-700' };
  return { Icon: MessageSquare, label: 'Message', cls: 'bg-slate-100 text-slate-600' };
}

// Live list of every message ReachPulse sent: when, to whom, what, and whether it went through.
export default function LiveMessageLog() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [live, setLive] = useState(false);
  const [, setFreshTick] = useState(0);
  const fresh = useRef(new Set()); // ids that just arrived (highlighted for a few seconds)
  const reloadTimer = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/api/message-log?limit=60`);
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || `Request failed (${response.status})`);
      setEntries(body.entries || []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const scheduleReload = useCallback(() => {
    clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(load, 800);
  }, [load]);

  useEffect(() => {
    load();
    const poll = setInterval(load, 60000); // safety net if the socket drops
    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });

    socket.on('connect', () => setLive(true));
    socket.on('disconnect', () => setLive(false));

    // A message just went out: show it immediately, then refresh so template text is filled in.
    socket.on('message:new', (message) => {
      if (message?.direction !== 'outbound' || !message.waId) return;
      const entry = entryFromMessage(message);
      fresh.current.add(entry.id);
      setTimeout(() => { fresh.current.delete(entry.id); setFreshTick((n) => n + 1); }, 5000);
      setEntries((previous) => (previous.some((item) => item.id === entry.id) ? previous : [entry, ...previous].slice(0, MAX_ROWS)));
      scheduleReload();
    });

    // Sent -> delivered -> read / failed: update the row in place.
    socket.on('message:status', ({ waMessageId, status }) => {
      if (!waMessageId || !status) return;
      setEntries((previous) => previous.map((item) => (item.waMessageId === waMessageId ? { ...item, status } : item)));
      scheduleReload(); // also brings in the failure reason
    });

    return () => {
      clearInterval(poll);
      clearTimeout(reloadTimer.current);
      socket.disconnect();
    };
  }, [load, scheduleReload]);

  const visible = useMemo(() => entries.filter((entry) => {
    if (filter === 'template') return entry.kind === 'template';
    if (filter === 'chat') return entry.kind !== 'template';
    if (filter === 'failed') return logColor(entry.status) === 'red';
    return true;
  }), [entries, filter]);

  const counts = useMemo(() => {
    const result = { green: 0, red: 0, blue: 0 };
    entries.forEach((entry) => { result[logColor(entry.status)] += 1; });
    return result;
  }, [entries]);

  return (
    <section className="mt-6 rounded-xl border border-slate-100 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-800">Live message log</h3>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${live ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${live ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'}`} />
              {live ? 'Live' : 'Connecting...'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Kis time par kis user ko kya message gaya, aur wo pahuncha ya nahi.</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className={`rounded-full border px-3 py-1 ${LOG_STYLES.green.pill}`}>{counts.green} sent</span>
        <span className={`rounded-full border px-3 py-1 ${LOG_STYLES.red.pill}`}>{counts.red} failed</span>
        <span className={`rounded-full border px-3 py-1 ${LOG_STYLES.blue.pill}`}>{counts.blue} pending</span>
        <span className="mx-1 hidden h-4 w-px bg-slate-200 sm:block" />
        {FILTERS.map((item) => (
          <button key={item.id} type="button" onClick={() => setFilter(item.id)} className={`rounded-full px-3 py-1 ${filter === item.id ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            {item.label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

      {!error && visible.length === 0 && (
        <p className="mt-4 rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
          {entries.length === 0 ? 'Abhi tak koi message nahi bheja gaya. Jaise hi bhejoge, yahan live dikhega.' : 'Is filter mein koi message nahi.'}
        </p>
      )}

      <ul className="mt-2 max-h-[460px] divide-y divide-slate-100 overflow-y-auto">
        {visible.map((entry) => {
          const color = logColor(entry.status);
          const clock = formatClock(entry.at);
          const badge = kindBadge(entry);
          const BadgeIcon = badge.Icon;
          return (
            <li
              key={entry.id}
              onClick={() => navigate(`/inbox?chat=${encodeURIComponent(entry.waId)}`)}
              className={`flex cursor-pointer items-start gap-3 px-2 py-3 transition-colors hover:bg-slate-50 ${fresh.current.has(entry.id) ? 'bg-emerald-50' : ''}`}
            >
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${LOG_STYLES[color].dot}`} />

              <div className="w-[84px] shrink-0">
                <p className="text-xs font-semibold tabular-nums text-slate-800">{clock.time}</p>
                <p className="text-[11px] text-slate-400">{clock.day}</p>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-semibold text-slate-800">{entry.contactName || `+${entry.waId}`}</span>
                  {entry.contactName && <span className="text-xs text-slate-500">+{entry.waId}</span>}
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                    <BadgeIcon size={11} /> {badge.label}
                  </span>
                  {entry.campaignName && <span className="text-[11px] text-slate-400">{entry.campaignName}</span>}
                </div>
                {entry.summary && <p className="mt-1 line-clamp-2 break-words text-xs text-slate-600">{entry.summary}</p>}
                {entry.error && <p className={`mt-1 break-words text-[11px] ${LOG_STYLES.red.text}`}>{entry.error}</p>}
              </div>

              <TemplateStatusPill status={entry.status} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}