const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables (backend/.env first, fallback to ../.env)
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const {
  COLLECTION_PREFIX,
  initFirebase,
  testFirebaseConnection,
  getConnectionState
} = require('./utils/firebase');

// Initialize passport config (Google OAuth)
const passport = require('./utils/passportConfig');

const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const reportRoutes = require('./routes/reportRoutes');
const systemRoutes = require('./routes/systemRoutes');
const assessmentRoutes = require('./routes/assessmentRoutes');
const assessmentTemplateRoutes = require('./routes/assessmentTemplateRoutes');
const aiRoutes = require('./routes/aiRoutes');
const resumeRoutes = require('./routes/resumeRoutes');
const workspaceRoutes = require('./routes/workspaceRoutes');
const messageRoutes = require('./routes/messageRoutes');
const academicRoutes = require('./routes/academicRoutes');
const facultyRoutes = require('./routes/facultyRoutes');
const enrollmentRoutes = require('./routes/enrollmentRoutes');

const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const app = express();

// Trust Render's reverse proxy so req.protocol / rate limiting / OAuth callbacks work over HTTPS
app.set('trust proxy', 1);

// ─── Security & Logging Middleware ───────────────────────────────────────────
app.use(helmet());

const defaultClientOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173'
];

const configuredClientOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = [...new Set([...defaultClientOrigins, ...configuredClientOrigins])];

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  credentials: true
};
app.use(cors(corsOptions));

// Log HTTP requests in dev/prod
if (process.env.NODE_ENV === 'production') {
  app.use(morgan('combined'));
} else {
  app.use(morgan('dev'));
}

// Rate Limiting (prevent DOS / brute-force)
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute window for dev
  max: 5000, // 5000 requests per minute
  message: { success: false, error: 'Too many requests from this IP, please try again later.' }
});
app.use('/api', apiLimiter);

// Specific stricter limiter for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Allow 100 logins in dev
  message: { success: false, error: 'Too many login attempts. Please try again later.' }
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Middlewares
app.use(express.json());
app.use(passport.initialize());
app.use(express.urlencoded({ extended: true }));

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/report', reportRoutes);
app.use('/api/system', systemRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/assessment-templates', assessmentTemplateRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/workspace', workspaceRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/academic', academicRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/enrollments', enrollmentRoutes);

// Health Check Route (used by Render/uptime bots)
app.get('/api/health', (req, res) => {
  const dbState = getConnectionState();
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date(),
    uptime: process.uptime(),
    dbType: 'firebase-firestore',
    dbPrefix: dbState.collectionPrefix,
    dbConfigured: dbState.configured,
    dbConnected: dbState.connected,
    ...(dbState.lastError ? { dbError: dbState.lastError } : {})
  });
});

// Base Endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to the Student Performance Prediction System API',
    database: 'firebase-firestore',
    collectionPrefix: COLLECTION_PREFIX
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal Server Error'
  });
});

// Bind HTTP server immediately so Render health checks always pass
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
  console.log(`Using Firebase Firestore with collection prefix "${COLLECTION_PREFIX}"`);

  initFirebase();
  testFirebaseConnection()
    .then((result) => {
      if (result.connected) {
        console.log(`Firebase Firestore connected successfully (project: ${result.projectId}, prefix: "${result.prefix}").`);
      } else {
        console.error('Firebase Firestore connection check failed:', result.error);
      }
    })
    .catch((err) => {
      console.error('Firebase Firestore initialization error:', err.message);
    });
});
