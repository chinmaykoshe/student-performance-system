const path = require('path');
const dotenv = require('dotenv');
const { initializeApp, getApps, getApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, limit } = require('firebase/firestore');

// Load backend/.env first, then fallback to project root ../.env without overriding
dotenv.config({ path: path.join(__dirname, '..', '.env') });
dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const COLLECTION_PREFIX = (process.env.FIREBASE_COLLECTION_PREFIX || 'stud_').trim();

const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY || process.env.REACT_APP_FIREBASE_API_KEY || '',
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || process.env.REACT_APP_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.FIREBASE_PROJECT_ID || process.env.REACT_APP_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || process.env.REACT_APP_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.FIREBASE_APP_ID || process.env.REACT_APP_FIREBASE_APP_ID || ''
};

const measurementId = process.env.FIREBASE_MEASUREMENT_ID || process.env.REACT_APP_FIREBASE_MEASUREMENT_ID || '';
if (measurementId) {
  firebaseConfig.measurementId = measurementId;
}

const isFirebaseConfigured = () =>
  Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

let firebaseApp = null;
let firestoreDb = null;
let connectionState = {
  connected: false,
  lastCheckedAt: null,
  lastError: null
};

const getCollectionName = (baseName) => {
  if (!baseName) {
    throw new Error('Collection base name is required');
  }
  return baseName.startsWith(COLLECTION_PREFIX)
    ? baseName
    : `${COLLECTION_PREFIX}${baseName}`;
};

const initFirebase = () => {
  if (!isFirebaseConfigured()) {
    const missing = [];
    if (!firebaseConfig.apiKey) missing.push('FIREBASE_API_KEY / REACT_APP_FIREBASE_API_KEY');
    if (!firebaseConfig.projectId) missing.push('FIREBASE_PROJECT_ID / REACT_APP_FIREBASE_PROJECT_ID');
    if (!firebaseConfig.appId) missing.push('FIREBASE_APP_ID / REACT_APP_FIREBASE_APP_ID');
    connectionState = {
      connected: false,
      lastCheckedAt: new Date(),
      lastError: `Missing Firebase environment variables: ${missing.join(', ')}`
    };
    return null;
  }

  if (!firebaseApp) {
    firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }

  if (!firestoreDb) {
    firestoreDb = getFirestore(firebaseApp);
  }

  return firestoreDb;
};

const getDb = () => {
  const db = initFirebase();
  if (!db) {
    throw new Error(connectionState.lastError || 'Firebase is not configured');
  }
  return db;
};

const testFirebaseConnection = async (timeoutMs = 10000) => {
  const db = initFirebase();
  if (!db) {
    return { connected: false, error: connectionState.lastError };
  }

  try {
    const probeCol = collection(db, getCollectionName('system_settings'));
    const probePromise = getDocs(query(probeCol, limit(1)));
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Firebase connection check timed out after ${timeoutMs}ms`)), timeoutMs)
    );

    await Promise.race([probePromise, timeoutPromise]);
    connectionState = {
      connected: true,
      lastCheckedAt: new Date(),
      lastError: null
    };
    return { connected: true, projectId: firebaseConfig.projectId, prefix: COLLECTION_PREFIX };
  } catch (err) {
    connectionState = {
      connected: false,
      lastCheckedAt: new Date(),
      lastError: err.message
    };
    return { connected: false, error: err.message };
  }
};

const getConnectionState = () => ({
  ...connectionState,
  configured: isFirebaseConfigured(),
  projectId: firebaseConfig.projectId || null,
  collectionPrefix: COLLECTION_PREFIX
});

module.exports = {
  COLLECTION_PREFIX,
  firebaseConfig,
  isFirebaseConfigured,
  getCollectionName,
  initFirebase,
  getDb,
  testFirebaseConnection,
  getConnectionState
};
