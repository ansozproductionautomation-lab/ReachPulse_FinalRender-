const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  // Index is declared once below (schema.index) to avoid Mongoose's duplicate-index warning.
  waMessageId: { type: String },
  waId: { type: String, required: true, index: true },
  contactName: { type: String, default: '' },
  direction: { type: String, enum: ['inbound', 'outbound'], required: true },
  type: { type: String, default: 'text' },
  text: { type: String, default: '' },
  status: { type: String, default: 'received' },
  templateName: { type: String, default: '' },
  templateLanguage: { type: String, default: '' },
  templateParams: { type: [String], default: [] }, // the {{1}}, {{2}} values that were sent
  templateHeader: { type: mongoose.Schema.Types.Mixed, default: null }, // media header sent with the template: { kind, id, link }
  campaignName: { type: String, default: '' },
  errorMessage: { type: String, default: '' },
  sentBy: { type: String, default: '' }, // 'bot' for AI auto-replies, empty for everything else
  // Attachments (photo / video / audio / document / sticker)
  mediaId: { type: String, default: '' }, // WhatsApp media id; the UI loads it via GET /api/media/:id
  mimeType: { type: String, default: '' },
  fileName: { type: String, default: '' },
  caption: { type: String, default: '' },
  externalRef: { type: String, default: '', index: true },
  timestamp: { type: Date, default: Date.now, index: true },
  raw: { type: mongoose.Schema.Types.Mixed }
}, { timestamps: true });

messageSchema.index({ waMessageId: 1 },{ unique: true, sparse: true });
module.exports = mongoose.model('Message', messageSchema);