/**
 * Creates the NoteFlow "tables" (collections), JSON-Schema validation and
 * indexes. Safe to run repeatedly: missing collections are created, existing
 * ones get their validator updated (collMod) and indexes re-asserted.
 *
 *   npm run db:init
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { connectDB } from '../config/db.js';

const oid = { bsonType: 'objectId' };
const nullableDate = { bsonType: ['date', 'null'] };
const text = (min = 0, max) => ({ bsonType: 'string', minLength: min, ...(max ? { maxLength: max } : {}) });
const bool = { bsonType: 'bool' };
const optionalDate = { bsonType: ['date', 'null'] };

const notesValidator = {
  $jsonSchema: {
    bsonType: 'object',
    required: ['owner', 'title', 'content'],
    additionalProperties: true,
    properties: {
      owner: oid,
      title: text(3, 100),
      content: text(1),
      category: { enum: ['Personal', 'Work', 'Ideas', 'Shopping'] },
      tags: { bsonType: 'array', maxItems: 5, items: { bsonType: 'string', minLength: 2, maxLength: 20 } },
      colour: { enum: ['emerald', 'sky', 'amber', 'rose', 'violet', 'slate'] },
      pinned: bool,
      archived: bool,
      trashed: bool,
      status: { enum: ['todo', 'doing', 'done'] },
      dueDate: nullableDate,
      reminderAt: nullableDate,
      createdAt: { bsonType: 'date' },
      updatedAt: { bsonType: 'date' },
    },
  },
};

const collections = [
  {
    name: 'users',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: text(2, 50),
          email: { bsonType: 'string' },
          password: text(20),
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [{ keys: { email: 1 }, options: { unique: true, name: 'email_unique' } }],
  },
  {
    name: 'notes',
    validator: notesValidator,
    indexes: [
      { keys: { owner: 1, updatedAt: -1 }, options: { name: 'owner_recent' } },
      { keys: { owner: 1, trashed: 1, archived: 1 }, options: { name: 'owner_views' } },
      { keys: { owner: 1, pinned: 1 }, options: { name: 'owner_pinned' } },
      { keys: { owner: 1, dueDate: 1 }, options: { name: 'owner_due' } },
      { keys: { owner: 1, reminderAt: 1 }, options: { name: 'owner_reminder' } },
      { keys: { title: 'text', content: 'text', tags: 'text' }, options: { name: 'notes_text' } },
    ],
  },
  {
    name: 'noteversions',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['owner', 'note', 'title'],
        properties: {
          owner: oid,
          note: oid,
          title: text(0, 100),
          content: { bsonType: 'string' },
          category: { enum: ['Personal', 'Work', 'Ideas', 'Shopping'] },
          tags: { bsonType: 'array', maxItems: 5, items: { bsonType: 'string' } },
          colour: { enum: ['emerald', 'sky', 'amber', 'rose', 'violet', 'slate'] },
          status: { enum: ['todo', 'doing', 'done'] },
          dueDate: optionalDate,
          snapshottedAt: { bsonType: 'date' },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { keys: { note: 1, snapshottedAt: -1 }, options: { name: 'note_recent' } },
      { keys: { owner: 1 }, options: { name: 'owner' } },
    ],
  },
  {
    name: 'plannertasks',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['owner', 'date', 'title'],
        properties: {
          owner: oid,
          date: { bsonType: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' },
          title: text(1, 200),
          start: { bsonType: 'string' },
          end: { bsonType: 'string' },
          done: bool,
          note: { bsonType: ['objectId', 'null'] },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [{ keys: { owner: 1, date: 1 }, options: { name: 'owner_day' } }],
  },
  {
    name: 'attachments',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['owner', 'note', 'name', 'size', 'data'],
        properties: {
          owner: oid,
          note: oid,
          name: text(1, 255),
          mime: { bsonType: 'string' },
          size: { bsonType: ['int', 'long', 'double'], minimum: 0 },
          data: { bsonType: 'binData' },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      { keys: { note: 1 }, options: { name: 'note' } },
      { keys: { owner: 1 }, options: { name: 'owner' } },
    ],
  },
  {
    name: 'settings',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['owner'],
        properties: {
          owner: oid,
          theme: { enum: ['dark', 'light'] },
          lang: text(1, 10),
          motion: { enum: ['system', 'reduced'] },
          aiBackend: { bsonType: 'string' },
          aiModel: { bsonType: 'string' },
          createdAt: { bsonType: 'date' },
          updatedAt: { bsonType: 'date' },
        },
      },
    },
    indexes: [{ keys: { owner: 1 }, options: { unique: true, name: 'owner_unique' } }],
  },
];

export async function initDb() {
  const conn = await connectDB();
  const db = conn.db;
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));

  for (const { name, validator, indexes } of collections) {
    if (!existing.has(name)) {
      await db.createCollection(name, { validator, validationLevel: 'moderate', validationAction: 'error' });
      console.log(`  + created  ${name}`);
    } else {
      await db.command({ collMod: name, validator, validationLevel: 'moderate', validationAction: 'error' });
      console.log(`  ~ updated  ${name}`);
    }
    for (const { keys, options } of indexes) {
      await db.collection(name).createIndex(keys, options);
    }
  }

  // Remove duplicates mongoose auto-created before autoIndex was disabled.
  const redundant = { notes: ['owner_1'], noteversions: ['note_1'], plannertasks: ['owner_1'] };
  for (const [collection, names] of Object.entries(redundant)) {
    const present = new Set((await db.collection(collection).indexes()).map((i) => i.name));
    for (const indexName of names) {
      if (present.has(indexName)) {
        await db.collection(collection).dropIndex(indexName);
        console.log(`  - dropped   ${collection}.${indexName} (duplicate)`);
      }
    }
  }

  return db;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  initDb()
    .then(async (db) => {
      console.log(`\n[db:init] database "${db.databaseName}" is ready`);
      for (const { name } of collections) {
        const count = await db.collection(name).countDocuments();
        console.log(`  ${name.padEnd(14)} ${count} document(s)`);
      }
      await mongoose.disconnect();
    })
    .catch(async (err) => {
      console.error('[db:init] failed:', err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
