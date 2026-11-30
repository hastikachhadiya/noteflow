import mongoose from 'mongoose';

/** One item in a day's planner. `date` is a local calendar day: YYYY-MM-DD. */
const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    start: { type: String, default: '', match: /^([01]\d|2[0-3]):[0-5]\d$|^$/ },
    end: { type: String, default: '', match: /^([01]\d|2[0-3]):[0-5]\d$|^$/ },
    done: { type: Boolean, default: false },
    note: { type: mongoose.Schema.Types.ObjectId, ref: 'Note', default: null },
  },
  { timestamps: true },
);

schema.index({ owner: 1, date: 1 });

export default mongoose.model('PlannerTask', schema);
