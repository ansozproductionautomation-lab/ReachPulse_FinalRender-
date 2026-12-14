const mongoose = require('mongoose');
const { DEFAULT_PERMISSIONS } = require('../config/permissions');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'agent'], default: 'agent' },
    // Pages an agent may open (admins always get every page).
    permissions: { type: [String], default: () => [...DEFAULT_PERMISSIONS] },
    active: { type: Boolean, default: true }, // admin can switch an account off
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);