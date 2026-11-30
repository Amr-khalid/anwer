import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/authRoutes.js';
import requestRoutes from './routes/requestRoutes.js';
import offerRoutes from './routes/offerRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import executorRoutes from './routes/executorRoutes.js';
import volunteerRoutes from './routes/volunteerRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import { connectDB } from './lib/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

try {
  process.loadEnvFile(path.join(__dirname, '.env'));
} catch (e) {
  console.log('Using default environment variables');
}

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request Logging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// API Routes (Ensure DB warm connection on serverless cold starts)
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
  } catch (_) {}
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/executors', executorRoutes);
app.use('/api/volunteer-centers', volunteerRoutes);
app.use('/api/notifications', notificationRoutes);

// Static assets (Serve server/static/leaflet first for standalone Vercel deploy, fallback to root node_modules)
app.use('/static/leaflet', express.static(path.join(__dirname, 'static/leaflet')));
app.use('/static/leaflet', express.static(path.join(__dirname, '../node_modules/leaflet/dist')));

// Root & Health check endpoints
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    app: 'Khadamat Backend API',
    version: '1.0.0',
    health: '/api/health',
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'Khadamat Backend API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// Try establishing DB connection at startup (non-blocking)
connectDB().then(() => {
  console.log('📡 Connected to MongoDB Atlas cluster');
}).catch((err) => {
  console.log('⚡ Running in resilient fallback mode (In-Memory Mock Store Active)');
});

// Start local HTTP listener only outside Vercel serverless runtime
if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Khadamat Backend API running on http://localhost:${PORT}`);
    console.log(`📋 Health check available at: http://localhost:${PORT}/api/health`);
  });
}

export default app;
