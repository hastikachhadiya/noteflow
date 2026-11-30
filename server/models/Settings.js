import mongoose from 'mongoose';

/** Per-user app preferences (theme, language, motion, AI endpoint). */
const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
    lang: { type: String, default: 'en', maxlength: 10 },
    motion: { type: String, enum: ['system', 'reduced'], default: 'system' },
    aiBackend: { type: String, default: '' },
    aiModel: { type: String, default: '' },
  },
  { timestamps: true },
);

export default mongoose.model('Settings', schema);
