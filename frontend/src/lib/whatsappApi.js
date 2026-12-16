import { API_BASE } from './apiBase';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const getConversations = () => request('/api/conversations');
export const getMessages = (waId) => request(`/api/messages/${encodeURIComponent(waId)}`);
export const getTemplateLog = (waId = '') => request(`/api/template-log${waId ? `?waId=${encodeURIComponent(waId)}` : ''}`);
export const sendMessage = (to, text) => request('/api/messages', {
  method: 'POST', body: JSON.stringify({ to, text })
});

// ---------------------------------------------------------------------------
// Attachments (photo / video / audio / document)
// Limits mirror the backend (server.js -> CHAT_MEDIA) and the WhatsApp Cloud API.
// ---------------------------------------------------------------------------

const MB = 1024 * 1024;

export const ATTACH_OPTIONS = {
  photo: { label: 'Photo', accept: 'image/jpeg,image/png' },
  video: { label: 'Video', accept: 'video/mp4,video/3gpp' },
  audio: { label: 'Audio', accept: 'audio/aac,audio/mp4,audio/mpeg,audio/amr,audio/ogg,.aac,.m4a,.mp3,.amr,.ogg' },
  document: { label: 'Document', accept: '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt' }
};

const KIND_LIMITS = {
  image: { max: 5 * MB, label: 'Photo' },
  video: { max: 16 * MB, label: 'Video' },
  audio: { max: 16 * MB, label: 'Audio' },
  document: { max: 20 * MB, label: 'Document' }
};

const MIME_TO_KIND = {
  'image/jpeg': 'image', 'image/png': 'image',
  'video/mp4': 'video', 'video/3gpp': 'video',
  'audio/aac': 'audio', 'audio/mp4': 'audio', 'audio/mpeg': 'audio', 'audio/amr': 'audio', 'audio/ogg': 'audio',
  'application/pdf': 'document', 'text/plain': 'document',
  'application/msword': 'document',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
  'application/vnd.ms-excel': 'document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'document',
  'application/vnd.ms-powerpoint': 'document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'document'
};

// Some browsers/OSes leave file.type empty: fall back to the extension.
const EXT_TO_MIME = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
  mp4: 'video/mp4', '3gp': 'video/3gpp',
  aac: 'audio/aac', m4a: 'audio/mp4', mp3: 'audio/mpeg', amr: 'audio/amr', ogg: 'audio/ogg',
  pdf: 'application/pdf', txt: 'text/plain',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
};

export function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MB) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / MB).toFixed(1)} MB`;
}

// Returns { kind, mime } for a supported file, or { error } with a user-friendly message.
export function describeFile(file) {
  const ext = String(file?.name || '').split('.').pop().toLowerCase();
  const mime = String(file?.type || '').split(';')[0].toLowerCase() || EXT_TO_MIME[ext] || '';
  const kind = MIME_TO_KIND[mime];

  if (!kind) return { error: `"${file?.name || 'This file'}" is not supported. Use JPG/PNG, MP4/3GP, audio, PDF, Word, Excel, PowerPoint or TXT.` };

  const limit = KIND_LIMITS[kind];
  if (file.size > limit.max) {
    return { error: `${limit.label} is too large (${formatFileSize(file.size)}). Max ${limit.max / MB} MB.` };
  }
  if (file.size === 0) return { error: 'This file is empty.' };

  return { kind, mime };
}

// Sends the raw file to the backend. onProgress receives 0-100 while uploading.
export function sendMediaMessage(to, file, caption = '', onProgress) {
  const info = describeFile(file);
  if (info.error) return Promise.reject(new Error(info.error));

  const params = new URLSearchParams({ to, filename: file.name || '', caption });

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}/api/messages/media?${params.toString()}`);
    xhr.setRequestHeader('Content-Type', info.mime);
    xhr.responseType = 'json';

    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
      };
    }

    xhr.onload = () => {
      const data = xhr.response || {};
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(new Error(data.error || data.message || 'Could not send the file.'));
    };
    xhr.onerror = () => reject(new Error('Network error while uploading the file.'));
    xhr.ontimeout = () => reject(new Error('Upload timed out.'));
    xhr.timeout = 120000;
    xhr.send(file);
  });
}

// URL the browser uses to show / download a message attachment (served by GET /api/media/:id).
export function mediaUrl(mediaId, { download = false, name = '' } = {}) {
  const base = `${API_BASE}/api/media/${encodeURIComponent(mediaId)}`;
  if (!download) return base;
  return `${base}?download=1&name=${encodeURIComponent(name || '')}`;
}


// new code push it change with auth working
export { API_BASE };