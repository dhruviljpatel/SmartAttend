import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes';
import studentRoutes from './routes/studentRoutes';
import subjectRoutes from './routes/subjectRoutes';
import attendanceRoutes from './routes/attendanceRoutes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const getMlServiceUrl = (): string =>
  (process.env.ML_SERVICE_URL || 'http://localhost:8000').trim().replace(/\/+$/, '');

const DEFAULT_FRONTEND_ORIGIN = 'https://smartattend.dhruviljpatel.me';
const DEFAULT_ML_ORIGIN = 'https://smartattend-1-mnyf.onrender.com';

const getAllowedOrigins = (): Set<string> => {
  const origins = new Set<string>([DEFAULT_FRONTEND_ORIGIN, DEFAULT_ML_ORIGIN]);
  const envOrigins = [process.env.FRONTEND_URL, process.env.CORS_ORIGIN, process.env.ML_SERVICE_URL]
    .filter(Boolean)
    .join(',')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  for (const origin of envOrigins) {
    origins.add(origin);
  }

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:8000');
  }

  return origins;
};

const allowedOrigins = getAllowedOrigins();

// Middlewares with restricted CORS and 50MB payload limit for classroom multi-photo submissions
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server calls, cron checks, and ML service requests with no Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.trim().replace(/\/+$/, '');
      callback(null, allowedOrigins.has(normalized));
    },
  })
);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Primary /api routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/attendance', attendanceRoutes);

// Fallback routes in case client omitted /api in base URL
app.use('/auth', authRoutes);
app.use('/students', studentRoutes);
app.use('/subjects', subjectRoutes);
app.use('/attendance', attendanceRoutes);

let inflightMlProbe: Promise<Record<string, any>> | null = null;

async function runMlHealthProbe(): Promise<Record<string, any>> {
  const mlUrl = getMlServiceUrl();
  const startedAt = Date.now();
  const mlStatus: Record<string, any> = {
    url: mlUrl,
    reachable: false,
  };

  try {
    // Allow up to 65s so a single request can hold open through a Render ML cold-start
    // without timing out early and triggering Render's 429 hibernate-rate-limit on retries.
    const mlRes = await fetch(`${mlUrl}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(65000),
    });
    mlStatus.statusCode = mlRes.status;
    mlStatus.reachable = mlRes.ok;
    mlStatus.latencyMs = Date.now() - startedAt;

    if (mlRes.ok) {
      const data = await mlRes.json().catch(() => null);
      mlStatus.data = data;
      if (data && typeof data === 'object' && 'models_loaded' in data) {
        mlStatus.modelsLoaded = Boolean(data.models_loaded);
      }
    } else {
      mlStatus.error = `ML service responded with HTTP ${mlRes.status}`;
      const rawText = await mlRes.text().catch(() => '');
      mlStatus.details = rawText.includes('<!DOCTYPE html>')
        ? 'Render 502 Bad Gateway HTML: ML service container failed to respond to Render proxy'
        : rawText.slice(0, 300);
    }
  } catch (err: any) {
    mlStatus.reachable = false;
    mlStatus.latencyMs = Date.now() - startedAt;
    mlStatus.error = err.message || 'Connection failed';
  }

  return mlStatus;
}

// Deduplicate concurrent ML health probes so boot warmup and /api/health/ml share one request
function probeMlHealth(): Promise<Record<string, any>> {
  if (!inflightMlProbe) {
    inflightMlProbe = runMlHealthProbe().finally(() => {
      inflightMlProbe = null;
    });
  }
  return inflightMlProbe;
}

// Root health route so Render's default GET / and HEAD / checks return 200 OK
app.get('/', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'SmartAttend API',
    timestamp: new Date().toISOString(),
  });
});

// Health check routes: /api/health checks backend only unless ?includeMl=1 is passed
app.get(['/api/health', '/health'], async (req, res) => {
  const includeMl = req.query.includeMl === '1' || req.query.includeMl === 'true';
  if (!includeMl) {
    res.json({
      status: 'ok',
      message: 'SmartAttend API is running',
      timestamp: new Date().toISOString(),
      mlUrl: getMlServiceUrl(),
    });
    return;
  }

  const mlStatus = await probeMlHealth();

  res.json({
    status: 'ok',
    message: 'SmartAttend API is running',
    timestamp: new Date().toISOString(),
    mlService: mlStatus,
  });
});

// Dedicated endpoint for waking and inspecting the Python ML service
app.get(['/api/health/ml', '/health/ml'], async (_req, res) => {
  const mlStatus = await probeMlHealth();

  res.json({
    status: mlStatus.reachable ? 'ok' : 'unavailable',
    message: mlStatus.reachable
      ? 'SmartAttend ML service is awake'
      : mlStatus.error || 'ML service is waking up or unreachable',
    timestamp: new Date().toISOString(),
    mlService: mlStatus,
  });
});

// Start the server (ML service is woken strictly on demand, never automatically on boot)
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
