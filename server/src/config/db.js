import dns from 'node:dns';
import mongoose from 'mongoose';

let connectionPromise = null;

function ensureSrvDnsFallback() {
  if (process.env.VERCEL) return;
  try {
    const servers = dns.getServers();
    const onlyLoopback =
      servers.length > 0 && servers.every((s) => s === '127.0.0.1' || s === '::1');
    if (onlyLoopback) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }
  } catch {
    // Keep default resolver if querying/setting DNS servers is unavailable.
  }
}

export async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error(
      'MONGO_URI is missing. Add it to server/.env or Vercel environment variables.',
    );
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!connectionPromise) {
    ensureSrvDnsFallback();
    const dbName = process.env.MONGO_DB_NAME || 'spliteasy';
    connectionPromise = mongoose
      .connect(uri, { dbName })
      .then((conn) => {
        console.log(`Connected to MongoDB Atlas (db: ${dbName})`);
        return conn.connection;
      })
      .catch((err) => {
        connectionPromise = null;
        throw err;
      });
  }

  return connectionPromise;
}

export function getDbStatus() {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
