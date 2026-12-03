import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useSearchParams } from 'react-router-dom';
import { Search, Send, MessageCircle, RefreshCw, CircleUserRound, Bot, Paperclip, Image as ImageIcon, Video, FileText, Music, X, ClipboardList } from 'lucide-react';
import { getBotState, resumeBot } from '../lib/automationApi';
import { API_BASE, ATTACH_OPTIONS, describeFile, formatFileSize, getConversations, getMessages, getTemplateLog, sendMediaMessage, sendMessage } from '../lib/whatsappApi';
import MessageMedia from '../Components/MessageMedia';
import TemplateLogPanel, { TemplateStatusPill } from '../Components/TemplateLogPanel';
import TemplateMessageBody from '../Components/TemplateMessageBody';
import { LOG_STYLES, logColor } from '../lib/templateLogStatus';

const ATTACH_MENU = [
  { key: 'photo', Icon: ImageIcon, color: 'bg-fuchsia-100 text-fuchsia-600' },
  { key: 'video', Icon: Video, color: 'bg-rose-100 text-rose-600' },
  { key: 'document', Icon: FileText, color: 'bg-indigo-100 text-indigo-600' },
  { key: 'audio', Icon: Music, color: 'bg-amber-100 text-amber-600' }
];

export default function Inbox() {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [botPaused, setBotPaused] = useState(false);
  const [templateLog, setTemplateLog] = useState([]); // every template sent / failed / waiting, newest first
  const [logOpen, setLogOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  // Opened from a bell notification: /inbox?chat=<number> jumps straight to that customer.
  useEffect(() => {
    const chat = (searchParams.get('chat') || '').replace(/[^0-9]/g, '');
    if (!chat) return;
    setActiveId(chat);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  // Attachment state
  const [attachment, setAttachment] = useState(null); // { file, kind, previewUrl }
  const [menuOpen, setMenuOpen] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);
  const bottomRef = useRef(null);

  const refreshBotState = useCallback(async (waId) => {
    if (!waId) { setBotPaused(false); return; }
    try { setBotPaused((await getBotState(waId)).botPaused); }
    catch { /* bot state is optional: ignore if the automation API is unavailable */ }
  }, []);

  async function handleResumeBot() {
    try { await resumeBot(activeId); setBotPaused(false); }
    catch (err) { setError(err.message); }
  }

  const refreshConversations = useCallback(async () => {
    try {
      const data = await getConversations();
      setConversations(data.conversations || []);
      setActiveId(current => current || data.conversations?.[0]?.waId || '');
      setError('');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);

  const refreshMessages = useCallback(async (waId) => {
    if (!waId) { setMessages([]); return; }
    try {
      const data = await getMessages(waId);
      setMessages(data.messages || []);
    } catch (err) { setError(err.message); }
  }, []);

  const refreshTemplateLog = useCallback(async () => {
    try { setTemplateLog((await getTemplateLog()).entries || []); }
    catch { /* the log is optional: the chat still works without it */ }
  }, []);

  useEffect(() => { refreshConversations(); }, [refreshConversations]);
  useEffect(() => {
    refreshTemplateLog();
    const timer = setInterval(refreshTemplateLog, 30000); // pending -> sent without reloading
    return () => clearInterval(timer);
  }, [refreshTemplateLog]);
  useEffect(() => { refreshMessages(activeId); }, [activeId, refreshMessages]);
  useEffect(() => { refreshBotState(activeId); }, [activeId, refreshBotState]);

  useEffect(() => {
    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });
    socket.on('message:new', (message) => {
      refreshConversations();
      refreshTemplateLog();
      if (message.waId === activeId) refreshMessages(activeId);
    });
    socket.on('message:status', () => { refreshMessages(activeId); refreshTemplateLog(); });
    socket.on('bot:state', () => refreshBotState(activeId));
    socket.on('bot:handoff', () => refreshBotState(activeId));
    return () => socket.disconnect();
  }, [activeId, refreshConversations, refreshMessages, refreshBotState, refreshTemplateLog]);

  // Scroll to the newest message when the chat changes or a message arrives.
  useEffect(() => { bottomRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length, activeId]);

  // Free the preview URL when the attachment is replaced/removed, and when leaving the page.
  useEffect(() => () => { if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl); }, [attachment]);

  // A selected file belongs to one chat: clear it when switching chats.
  function selectChat(waId) {
    setAttachment(null); setMenuOpen(false); setUploadPct(0);
    setActiveId(waId);
  }

  const filtered = useMemo(() => conversations.filter(c => {
    const term = search.toLowerCase();
    return (c.contactName || '').toLowerCase().includes(term) || String(c.waId).includes(term) || (c.lastMessage || '').toLowerCase().includes(term);
  }), [conversations, search]);
  const activeConversation = conversations.find(c => c.waId === activeId);

  // Latest template per customer (for the coloured dot in the chat list) and the active customer's full log.
  const latestTemplateByUser = useMemo(() => {
    const map = new Map();
    templateLog.forEach(entry => { if (!map.has(entry.waId)) map.set(entry.waId, entry); }); // list is newest first
    return map;
  }, [templateLog]);
  const activeTemplateLog = useMemo(() => templateLog.filter(entry => entry.waId === activeId), [templateLog, activeId]);

  function pickAttachment(file) {
    if (!file) return;
    const info = describeFile(file);
    if (info.error) { setError(info.error); return; }
    setError('');
    setAttachment({
      file,
      kind: info.kind,
      previewUrl: info.kind === 'image' || info.kind === 'video' ? URL.createObjectURL(file) : ''
    });
    setMenuOpen(false);
  }

  function openPicker(optionKey) {
    const input = fileInputRef.current;
    if (!input) return;
    input.accept = ATTACH_OPTIONS[optionKey].accept;
    input.click();
  }

  function handleFileChosen(event) {
    pickAttachment(event.target.files?.[0]);
    event.target.value = ''; // allow choosing the same file again
  }

  function handlePaste(event) {
    const file = event.clipboardData?.files?.[0];
    if (file) { event.preventDefault(); pickAttachment(file); }
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (activeId) pickAttachment(event.dataTransfer?.files?.[0]);
  }

  async function handleSend(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!activeId || sending || (!text && !attachment)) return;
    setSending(true); setError(''); setUploadPct(0);
    try {
      if (attachment) {
        await sendMediaMessage(activeId, attachment.file, attachment.kind === 'audio' ? '' : text, setUploadPct);
        setAttachment(null);
      } else {
        await sendMessage(activeId, text);
      }
      setDraft('');
      await Promise.all([refreshMessages(activeId), refreshConversations()]);
    } catch (err) { setError(err.message); }
    finally { setSending(false); setUploadPct(0); }
  }

  const formatTime = (value) => {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const canSend = Boolean(draft.trim() || attachment) && !sending;
  const captionDisabled = attachment?.kind === 'audio'; // WhatsApp audio messages cannot have a caption

  return (
    <section className="h-[calc(100vh-72px)] min-h-[520px] p-3 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-slate-800">Inbox</h1><p className="mt-1 text-sm text-slate-500">Manage customer conversations from WhatsApp.</p></div>
        <button onClick={() => { refreshConversations(); refreshMessages(activeId); }} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"><RefreshCw size={15}/> Refresh</button>
      </div>
      {error && <div className="mb-3 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{error}</span><button type="button" onClick={() => setError('')} className="shrink-0 text-red-400 hover:text-red-600"><X size={16}/></button></div>}
      <div className="grid h-[calc(100%-82px)] min-h-[400px] grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:grid-cols-[290px_minmax(0,1fr)]">
        <aside className={`${activeId ? 'hidden md:flex' : 'flex'} min-h-0 flex-col border-r border-slate-200`}>
          <div className="border-b border-slate-100 p-3"><div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search conversations" className="w-full rounded-lg bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none ring-1 ring-transparent focus:ring-emerald-300"/></div></div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? <p className="p-5 text-sm text-slate-500">Loading conversations…</p> : filtered.length === 0 ? <div className="px-5 py-10 text-center"><MessageCircle size={26} className="mx-auto mb-2 text-slate-300"/><p className="text-sm font-medium text-slate-600">No conversations yet</p><p className="mt-1 text-xs leading-5 text-slate-400">Once your Meta webhook is configured, incoming WhatsApp chats will appear here.</p></div> : filtered.map(c => (
              <button key={c.waId} onClick={() => selectChat(c.waId)} className={`flex w-full gap-3 border-b border-slate-50 p-3 text-left hover:bg-slate-50 ${activeId === c.waId ? 'bg-emerald-50/70' : ''}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CircleUserRound size={20}/></span>
                <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-slate-800">{c.contactName || c.waId}</span><span className="shrink-0 text-[10px] text-slate-400">{formatTime(c.lastMessageAt)}</span></span><span className="mt-1 block truncate text-xs text-slate-500">{c.lastMessage || `[${c.lastMessageType || 'message'}]`}</span><span className="mt-1 flex items-center gap-1.5 truncate text-[10px] text-slate-400">+{c.waId}{latestTemplateByUser.get(c.waId) && <span className="flex min-w-0 items-center gap-1"><span className={`h-2 w-2 shrink-0 rounded-full ${LOG_STYLES[logColor(latestTemplateByUser.get(c.waId).status)].dot}`} /><span className={`truncate ${LOG_STYLES[logColor(latestTemplateByUser.get(c.waId).status)].text}`}>{latestTemplateByUser.get(c.waId).templateName}</span></span>}</span></span>
              </button>
            ))}
          </div>
        </aside>
        <div
          className={`${activeId ? 'flex' : 'hidden md:flex'} relative min-h-0 flex-col bg-[#f8fafc]`}
          onDragOver={(e) => { if (activeId) { e.preventDefault(); setDragging(true); } }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
          onDrop={handleDrop}
        >
          {dragging && <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-emerald-400 bg-emerald-50/90 text-sm font-semibold text-emerald-700">Drop a file to send</div>}
          {activeId ? <>
            <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3"><button className="text-sm text-emerald-700 md:hidden" onClick={() => selectChat('')}>← Chats</button><span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><CircleUserRound size={19}/></span><div><p className="text-sm font-semibold text-slate-800">{activeConversation?.contactName || activeId}</p><p className="text-xs text-slate-500">+{activeId}</p></div><div className="ml-auto flex items-center gap-2">{botPaused && <><span className="hidden items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-900 sm:flex"><Bot size={12}/> AI bot paused</span><button type="button" onClick={handleResumeBot} className="rounded-lg border border-emerald-600 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">Resume bot</button></>}<button type="button" onClick={() => setLogOpen(open => !open)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${logOpen ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}><ClipboardList size={14}/> Template log{activeTemplateLog.length > 0 && <span className="rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-600">{activeTemplateLog.length}</span>}</button></div></header>
            {logOpen && <TemplateLogPanel entries={activeTemplateLog} />}
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 sm:p-6">
              {messages.length === 0 ? <div className="m-auto max-w-xs text-center text-sm text-slate-400">No messages in this conversation yet.</div> : messages.map((m, i) => {
                const hasMedia = Boolean(m.mediaId);
                // Media messages keep a "[Image]"-style label in `text` (for previews / AI history); show only the real caption.
                const bodyText = m.templateContent ? '' : hasMedia ? (m.caption || '') : (m.text || `[${m.type}]`);
                return (
                  <div key={m._id || m.waMessageId || i} className={`flex ${m.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[82%] rounded-2xl px-3 py-2 shadow-sm sm:max-w-[70%] ${m.direction === 'outbound' ? 'rounded-br-sm bg-emerald-100 text-slate-800' : 'rounded-bl-sm border border-slate-100 bg-white text-slate-800'}`}>
                      {m.templateName && <div className="mb-1 flex flex-wrap items-center gap-1.5"><span className="text-[11px] font-semibold text-slate-600">Template: {m.templateName}</span><TemplateStatusPill status={m.status || 'sent'} /></div>}
                      {m.templateContent && <TemplateMessageBody content={m.templateContent} />}
                      {hasMedia && <div className={bodyText ? 'mb-2' : ''}><MessageMedia message={m} /></div>}
                      {bodyText && <p className="whitespace-pre-wrap break-words text-sm">{bodyText}</p>}
                      <div className="mt-1 flex justify-end gap-2 text-[10px] text-slate-400"><span>{formatTime(m.timestamp)}</span>{m.sentBy === 'bot' && <span className="font-semibold text-emerald-700">AI</span>}{m.direction === 'outbound' && <span className={m.templateName ? `font-semibold ${LOG_STYLES[logColor(m.status || 'sent')].text}` : ''}>{m.status || 'sent'}</span>}</div>
                      {m.templateName && m.status === 'failed' && m.errorMessage && <p className="mt-1 break-words text-[11px] text-red-600">{m.errorMessage}</p>}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {attachment && (
              <div className="flex items-center gap-3 border-t border-slate-200 bg-white px-4 py-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-500">
                  {attachment.kind === 'image' ? <img src={attachment.previewUrl} alt="" className="h-full w-full object-cover" />
                    : attachment.kind === 'video' ? <video src={attachment.previewUrl} className="h-full w-full object-cover" muted />
                    : attachment.kind === 'audio' ? <Music size={24} /> : <FileText size={24} />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-800">{attachment.file.name}</p>
                  <p className="text-xs text-slate-500">{attachment.kind.charAt(0).toUpperCase() + attachment.kind.slice(1)} · {formatFileSize(attachment.file.size)}{sending && uploadPct > 0 && uploadPct < 100 ? ` · Uploading ${uploadPct}%` : ''}</p>
                  {sending && <div className="mt-1 h-1 w-full overflow-hidden rounded bg-slate-100"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${uploadPct}%` }} /></div>}
                </div>
                <button type="button" disabled={sending} onClick={() => setAttachment(null)} className="shrink-0 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40" aria-label="Remove attachment"><X size={18} /></button>
              </div>
            )}

            <form onSubmit={handleSend} className="relative border-t border-slate-200 bg-white p-3 sm:p-4">
              <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChosen} />
              {menuOpen && <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute bottom-full left-3 z-20 mb-2 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg sm:left-4">
                  {ATTACH_MENU.map(({ key, Icon, color }) => (
                    <button key={key} type="button" onClick={() => openPicker(key)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-50">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full ${color}`}><Icon size={16} /></span>{ATTACH_OPTIONS[key].label}
                    </button>
                  ))}
                </div>
              </>}
              <div className="flex items-end gap-2">
                <button type="button" onClick={() => setMenuOpen(o => !o)} disabled={sending} aria-label="Attach file" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-emerald-700 disabled:opacity-50"><Paperclip size={18} /></button>
                <textarea value={draft} onChange={e => setDraft(e.target.value)} onPaste={handlePaste} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(e); } }} rows={1} maxLength={attachment ? 1024 : 4096} disabled={captionDisabled} placeholder={captionDisabled ? 'Audio messages cannot have a caption' : attachment ? 'Add a caption…' : 'Type a WhatsApp message…'} className="max-h-28 min-h-11 flex-1 resize-y rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none focus:border-emerald-400 disabled:bg-slate-50"/>
                <button disabled={!canSend} className="flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"><Send size={16}/><span className="hidden sm:inline">{sending ? 'Sending…' : 'Send'}</span></button>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">WhatsApp messaging rules apply. Outside the 24-hour customer-service window, use an approved template.</p>
            </form>
          </> : <div className="m-auto px-6 text-center"><MessageCircle size={40} className="mx-auto mb-3 text-slate-300"/><h2 className="font-semibold text-slate-700">Your WhatsApp inbox</h2><p className="mt-1 text-sm text-slate-400">Choose a conversation to view messages and reply.</p></div>}
        </div>
      </div>
    </section>
  );
}