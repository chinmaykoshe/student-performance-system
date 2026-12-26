const { createFirestoreModel } = require('../utils/firestoreModel');

const AuditLog = createFirestoreModel(
  'AuditLog',
  'audit_logs',
  {
    action: {
      type: String,
      required: true
    },
    performedBy: {
      type: String,
      required: true
    },
    details: {
      type: String,
      required: true
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  }
);

module.exports = AuditLog;
