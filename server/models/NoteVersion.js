import mongoose from 'mongoose';

/** Immutable snapshot of a note, kept per edit (last 25 per note). */
const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    note: { type: mongoose.Schema.Types.ObjectId, ref: 'Note', required: true, index: true },
    title: { type: String, required: true },
    content: { type: String, default: '' },
    category: { type: String, enum: ['Personal', 'Work', 'Ideas', 'Shopping'], default: 'Personal' },
    tags: { type: [String], default: [] },
    colour: { type: String, enum: ['emerald', 'sky', 'amber', 'rose', 'violet', 'slate'], default: 'emerald' },
    status: { type: String, enum: ['todo', 'doing', 'done'], default: 'todo' },
    dueDate: { type: Date, default: null },
    snapshottedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

schema.index({ note: 1, snapshottedAt: -1 });

export default mongoose.model('NoteVersion', schema);
