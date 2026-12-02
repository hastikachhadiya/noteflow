/**
 * Seeds a demo account with sample notes, version history and a planner day.
 * Idempotent: if the demo user already has notes, nothing is duplicated.
 *
 *   npm run db:seed
 *
 * Demo login → demo@noteflow.app / Demo!Pass123
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Note from '../models/Note.js';
import NoteVersion from '../models/NoteVersion.js';
import PlannerTask from '../models/PlannerTask.js';
import Settings from '../models/Settings.js';

const DEMO = {
  name: 'Demo User',
  email: 'demo@noteflow.app',
  password: 'Demo!Pass123',
};

const day = new Date();
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const plusDays = (n) => { const d = new Date(day); d.setDate(d.getDate() + n); return d; };

const notes = [
  {
    title: 'Welcome to NoteFlow',
    content: '# Welcome\n\nThis account lives in **MongoDB Atlas**.\n\n- Create notes with the API\n- Pin, archive and trash them\n- Track progress on the kanban board\n',
    category: 'Personal',
    tags: ['welcome', 'guide'],
    colour: 'emerald',
    pinned: true,
    status: 'todo',
    dueDate: null,
    reminderAt: null,
  },
  {
    title: 'Sprint planning — next two weeks',
    content: 'Ship the React client shell, move notes CRUD to the API, add optimistic updates and offline cache.',
    category: 'Work',
    tags: ['sprint', 'react'],
    colour: 'sky',
    pinned: false,
    status: 'doing',
    dueDate: plusDays(5),
    reminderAt: plusDays(4),
  },
  {
    title: 'Reading list',
    content: '1. Refactoring UI\n2. The Pragmatic Programmer\n3. Designing Data-Intensive Applications',
    category: 'Ideas',
    tags: ['books'],
    colour: 'violet',
    pinned: false,
    status: 'todo',
    dueDate: null,
    reminderAt: null,
  },
  {
    title: 'Weekly groceries',
    content: 'Milk, eggs, bread, coffee, fruit, olive oil.',
    category: 'Shopping',
    tags: ['food', 'weekly'],
    colour: 'amber',
    pinned: false,
    status: 'done',
    dueDate: plusDays(1),
    reminderAt: null,
  },
];

export async function seedData(db) {
  let user = await User.findOne({ email: DEMO.email });
  if (!user) {
    user = await User.create(DEMO);
    console.log(`  + created demo user ${DEMO.email}`);
  } else {
    console.log(`  = demo user already exists (${DEMO.email})`);
  }

  await Settings.findOneAndUpdate(
    { owner: user._id },
    { $setOnInsert: { theme: 'dark', lang: 'en', motion: 'system' } },
    { upsert: true, new: true },
  );

  const existing = await Note.countDocuments({ owner: user._id });
  if (existing > 0) {
    console.log(`  = demo user already has ${existing} note(s) - skipping sample data`);
  } else {
    const created = await Note.insertMany(notes.map((n) => ({ ...n, owner: user._id })));
    console.log(`  + inserted ${created.length} notes`);

    const first = created[0];
    await NoteVersion.create({
      owner: user._id,
      note: first._id,
      title: first.title,
      content: first.content.replace('This account lives', 'This account will live'),
      category: first.category,
      tags: first.tags,
      colour: first.colour,
      status: first.status,
      snapshottedAt: new Date(Date.now() - 60 * 60 * 1000),
    });
    console.log('  + inserted 1 note version');

    await PlannerTask.insertMany([
      { owner: user._id, date: ymd(day), title: 'Review the note schema', start: '09:00', end: '10:00', done: true },
      { owner: user._id, date: ymd(day), title: 'Wire the React client to /api/notes', start: '10:30', end: '12:30', done: false, note: first._id },
      { owner: user._id, date: ymd(plusDays(1)), title: 'Team sync', start: '15:00', end: '15:30', done: false },
    ]);
    console.log('  + inserted 3 planner tasks');
  }

  return { db, user };
}

/** Standalone entry: connect, then seed. */
export async function seedDb() {
  const conn = await connectDB();
  return seedData(conn.db);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  seedDb()
    .then(async ({ db }) => {
      console.log(`\n[db:seed] demo data ready in "${db.databaseName}"`);
      console.log('  login with demo@noteflow.app / Demo!Pass123');
      await mongoose.disconnect();
    })
    .catch(async (err) => {
      console.error('[db:seed] failed:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
