import mongoose from 'mongoose';

/** File attached to a note. Binary lives in `data`; metadata stays queryable. */
const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    note: { type: mongoose.Schema.Types.ObjectId, ref: 'Note', required: true, index: true },
    name: { type: String, required: true, maxlength: 255 },
    mime: { type: String, default: 'application/octet-stream' },
    size: { type: Number, required: true, min: 0 },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

export default mongoose.model('Attachment', schema);
