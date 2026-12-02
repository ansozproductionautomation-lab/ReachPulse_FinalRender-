// Keeps our own copy of WhatsApp media in MongoDB (GridFS).
// Meta only keeps media ~30 days and the download URL expires in ~5 minutes,
// so we download each file as soon as the webhook arrives and serve it from here.
// GridFS lives in your existing MongoDB, so it survives Render restarts/redeploys.

const mongoose = require('mongoose');

const BUCKET_NAME = 'whatsappMedia';
const GRAPH_BASE = 'https://graph.facebook.com';

function getBucket() {
  const db = mongoose.connection?.db;
  if (!db || mongoose.connection.readyState !== 1) return null;
  return new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET_NAME });
}

async function findStored(mediaId) {
  const bucket = getBucket();
  if (!bucket) return null;
  const files = await bucket.find({ filename: String(mediaId) }).limit(1).toArray();
  return files[0] ? { bucket, file: files[0] } : null;
}

async function putBuffer(mediaId, buffer, contentType) {
  const bucket = getBucket();
  if (!bucket) return false;
  if (await findStored(mediaId)) return true; // already saved

  await new Promise((resolve, reject) => {
    const upload = bucket.openUploadStream(String(mediaId), {
      metadata: { contentType: contentType || 'application/octet-stream' },
    });
    upload.on('error', reject);
    upload.on('finish', resolve);
    upload.end(buffer);
  });
  return true;
}

// Download one WhatsApp media file from Meta and store it. Retries a few times.
async function archiveInboundMedia(mediaId, { token, apiVersion, mimeHint } = {}) {
  if (!mediaId || !token) return false;
  if (!getBucket()) return false;
  if (await findStored(mediaId)) return true;

  const headers = { Authorization: `Bearer ${token}` };
  let lastError;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const metaRes = await fetch(`${GRAPH_BASE}/${apiVersion}/${mediaId}`, {
        headers,
        signal: AbortSignal.timeout(30000),
      });
      const meta = await metaRes.json().catch(() => ({}));
      if (!metaRes.ok || !meta.url) {
        throw new Error(meta?.error?.message || `Meta media lookup failed (${metaRes.status})`);
      }

      // The download URL needs the same Authorization header.
      const fileRes = await fetch(meta.url, { headers, signal: AbortSignal.timeout(90000) });
      if (!fileRes.ok) throw new Error(`Media download failed (${fileRes.status})`);

      const buffer = Buffer.from(await fileRes.arrayBuffer());
      const contentType =
        meta.mime_type || mimeHint || fileRes.headers.get('content-type') || 'application/octet-stream';

      return await putBuffer(mediaId, buffer, contentType);
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }

  console.error(`Could not archive media ${mediaId}:`, lastError?.message);
  return false;
}

// Send a stored file to the browser. Returns false if we don't have it.
async function sendStoredMedia(mediaId, res, { downloadName = '' } = {}) {
  const stored = await findStored(mediaId);
  if (!stored) return false;

  const { bucket, file } = stored;
  res.setHeader('Content-Type', file.metadata?.contentType || 'application/octet-stream');
  res.setHeader('Content-Length', file.length);
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (downloadName) {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${downloadName.replace(/[^\x20-\x7e]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`
    );
  }

  await new Promise((resolve, reject) => {
    const stream = bucket.openDownloadStreamByName(String(mediaId));
    stream.on('error', reject);
    res.on('close', resolve);
    stream.on('end', resolve);
    stream.pipe(res);
  });
  return true;
}

module.exports = { archiveInboundMedia, putBuffer, sendStoredMedia };