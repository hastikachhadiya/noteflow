import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    content: { type: String, required: true },
    category: { type: String, enum: ['Personal', 'Work', 'Ideas', 'Shopping'], default: 'Personal' },
    tags: { type: [String], default: [] },
    colour: { type: String, enum: ['emerald', 'sky', 'amber', 'rose', 'violet', 'slate'], default: 'emerald' },
    pinned: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    trashed: { type: Boolean, default: false },
    status: { type: String, enum: ['todo', 'doing', 'done'], default: 'todo' },
    dueDate: { type: Date, default: null },
    reminderAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.model('Note', schema);
