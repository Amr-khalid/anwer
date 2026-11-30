import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

try {
  process.loadEnvFile(path.join(__dirname, '../.env'));
} catch (e) {}

let isConnected = false;
let pendingConnectPromise = null;

export async function connectDB() {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (pendingConnectPromise) {
    return pendingConnectPromise;
  }

  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/munafizeen';

  pendingConnectPromise = (async () => {
    try {
      const opts = {
        bufferCommands: false,
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
        maxPoolSize: 20,
      };

      const conn = await mongoose.connect(uri, opts);
      isConnected = true;
      console.log('✅ MongoDB connected successfully to database');
      return conn;
    } catch (err) {
      console.error('⚠️ MongoDB connection warning (Falling back to in-memory store):', err.message);
      isConnected = false;
      throw err;
    } finally {
      pendingConnectPromise = null;
    }
  })();

  return pendingConnectPromise;
}
