import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { Bell, CircleUserRound, CheckCheck, Trash2 } from 'lucide-react';
import { API_BASE, getConversations } from '../lib/whatsappApi';

const STORE_KEY = 'reachpulse_notifications';
const CHECKED_KEY = 'reachpulse_notifications_checked'; // last time this browser looked for new messages
const MAX_ITEMS = 30;

function loadItems() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
}

function saveItems(items) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(items)); } catch { /* storage full / blocked: bell still works for this session */ }
}

// Same id for the same message, whether it comes from the live socket or from the catch-up fetch.
const makeId = (waId, at) => `${waId}:${new Date(at).getTime()}`;

function fromMessage(message) {
  const at = message.timestamp || new Date().toISOString();
  return {
    id: makeId(message.waId, at),
    waId: String(message.waId),
    name: message.contactName || '',
    preview: message.caption || message.text || `[${message.type || 'message'}]`,
    at,
    read: false
  };
}

function fromConversation(conversation) {
  return {
    id: makeId(conversation.waId, conversation.lastMessageAt),
    waId: String(conversation.waId),
    name: conversation.contactName || '',
    preview: conversation.lastMessage || `[${conversation.lastMessageType || 'message'}]`,
    at: conversation.lastMessageAt,
    read: false
  };
}

function timeAgo(value) {
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (Number.isNaN(seconds)) return '';
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hr ago`;
  return new Date(value).toLocaleDateString([], { day: '2-digit', month: 'short' });
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const [items, setItems] = useState(loadItems);
  const [open, setOpen] = useState(false);
  const [, setTick] = useState(0);
  const wrapRef = useRef(null);

  const addNotification = useCallback((entry) => {
    setItems((previous) => (previous.some((item) => item.id === entry.id) ? previous : [entry, ...previous].slice(0, MAX_ITEMS)));
  }, []);

  useEffect(() => { saveItems(items); }, [items]);

  // Customers who wrote while this page was closed: pick them up when the app opens.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const lastChecked = Number(localStorage.getItem(CHECKED_KEY)) || 0;
      if (!lastChecked) { // first time in this browser: start fresh, no flood of old chats
        localStorage.setItem(CHECKED_KEY, String(Date.now()));
        return;
      }
      try {
        const data = await getConversations();
        if (cancelled) return;
        (data.conversations || [])
          .filter((c) => c.lastDirection === 'inbound' && new Date(c.lastMessageAt).getTime() > lastChecked)
          .reverse()
          .forEach((c) => addNotification(fromConversation(c)));
        localStorage.setItem(CHECKED_KEY, String(Date.now()));
      } catch { /* offline / backend asleep: try again next time */ }
    })();

    return () => { cancelled = true; };
  }, [addNotification]);

  // Live: a customer just sent a message.
  useEffect(() => {
    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });
    socket.on('message:new', (message) => {
      if (message?.direction !== 'inbound' || !message.waId) return;
      localStorage.setItem(CHECKED_KEY, String(Date.now()));
      addNotification(fromMessage(message));
    });
    return () => socket.disconnect();
  }, [addNotification]);

  // Keep "2 min ago" fresh.
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  // Close on outside click / Esc.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => { if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const unread = items.filter((item) => !item.read).length;

  const markAllRead = () => setItems((previous) => previous.map((item) => ({ ...item, read: true })));
  const clearAll = () => setItems([]);

  const openNotification = (item) => {
    setItems((previous) => previous.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry)));
    setOpen(false);
    navigate(`/inbox?chat=${encodeURIComponent(item.waId)}`);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        onClick={() => setOpen((value) => !value)}
        className={`relative rounded-lg p-2 transition hover:bg-gray-100 hover:text-emerald-700 ${open ? 'bg-gray-100 text-emerald-700' : 'text-gray-500'}`}
      >
        <Bell size={21} strokeWidth={1.8} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[360px] max-w-[92vw] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <p className="text-sm font-semibold text-gray-900">
              Notifications{unread > 0 && <span className="ml-2 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-600">{unread} new</span>}
            </p>
            <div className="flex items-center gap-1">
              <button type="button" onClick={markAllRead} disabled={unread === 0} title="Mark all as read" className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-emerald-700 disabled:opacity-40"><CheckCheck size={16} /></button>
              <button type="button" onClick={clearAll} disabled={items.length === 0} title="Clear all" className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100 hover:text-red-600 disabled:opacity-40"><Trash2 size={16} /></button>
            </div>
          </div>

          {items.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <Bell size={26} className="mx-auto mb-2 text-gray-300" />
              <p className="text-sm font-medium text-gray-600">No notifications yet</p>
              <p className="mt-1 text-xs text-gray-400">Jab koi customer WhatsApp par message karega, yahan dikhega.</p>
            </div>
          ) : (
            <ul className="max-h-[420px] divide-y divide-gray-50 overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => openNotification(item)} className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-gray-50 ${item.read ? '' : 'bg-emerald-50/50'}`}>
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CircleUserRound size={19} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${item.read ? 'font-medium text-gray-700' : 'font-semibold text-gray-900'}`}>{item.name || `+${item.waId}`}</span>
                        <span className="shrink-0 text-[10px] text-gray-400">{timeAgo(item.at)}</span>
                      </span>
                      <span className="mt-0.5 block text-[11px] text-gray-400">New message{item.name ? ` · +${item.waId}` : ''}</span>
                      <span className="mt-1 line-clamp-2 break-words text-xs text-gray-600">{item.preview}</span>
                    </span>
                    {!item.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}