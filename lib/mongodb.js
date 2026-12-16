import mongoose from 'mongoose';

const globalForMongoose = globalThis;

if (!globalForMongoose._mongooseCache) {
  globalForMongoose._mongooseCache = { conn: null, promise: null };
}

const cached = globalForMongoose._mongooseCache;

/**
 * Establishes and caches a Mongoose connection across serverless invocations
 * (Next.js App Router / Vercel) to avoid connection churn on cold or warm starts.
 */
export async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.includes('<db_password>') || uri === 'your_mongodb_connection_string') {
    throw new Error(
      'MONGODB_URI is not configured. Add it to .env.local or Vercel Project Settings.'
    );
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        // Serverless pool sizing: keep per-lambda pool small (5) with minPoolSize 0
        // so idle serverless functions do not hold Atlas connections open.
        maxPoolSize: 5,
        minPoolSize: 0,
        maxIdleTimeMS: 30000,
        connectTimeoutMS: 5000,
        socketTimeoutMS: 30000,
        serverSelectionTimeoutMS: 5000,
      })
      .then((m) => m);
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}

export default connectDB;
