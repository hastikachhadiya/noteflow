import mongoose from 'mongoose';

/**
 * Connects to MongoDB.
 *
 * - MONGODB_URI                       → real database (Atlas / local mongod)
 * - USE_MEMORY_DB=true                → spins up an in-memory MongoDB, so the
 *                                       app runs with zero setup (dev only)
 */
export async function connectDB() {
  const useMemory = process.env.USE_MEMORY_DB === 'true';
  let uri = useMemory ? null : process.env.MONGODB_URI;

  if (!uri && useMemory) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mem = await MongoMemoryServer.create();
    uri = mem.getUri('noteflow');
    globalThis.__noteflowMemoryMongo = mem;
    console.log('[noteflow-server] using in-memory MongoDB');
    const stop = async () => {
      await mongoose.disconnect().catch(() => {});
      await mem.stop().catch(() => {});
      process.exit(0);
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  }

  if (!uri) throw new Error('MONGODB_URI is not set (or set USE_MEMORY_DB=true for a throwaway in-memory DB)');

  // Indexes are created explicitly by `npm run db:init`; mongoose must not
  // race it with auto-generated duplicates.
  await mongoose.connect(uri, { autoIndex: false });
  console.log('[noteflow-server] MongoDB connected');
  return mongoose.connection;
}
