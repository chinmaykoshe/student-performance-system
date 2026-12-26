const { createFirestoreModel } = require('../utils/firestoreModel');

const AttendanceRecord = createFirestoreModel(
  'AttendanceRecord',
  'attendance_records',
  {
    student: {
      type: 'ObjectId',
      ref: 'Student',
      required: true
    },
    subject: {
      type: 'ObjectId',
      ref: 'Subject',
      required: true
    },
    faculty: {
      type: 'ObjectId',
      ref: 'User',
      required: true
    },
    date: {
      type: Date,
      required: true
    },
    status: {
      type: String,
      enum: ['Present', 'Absent', 'Late', 'Excused'],
      required: true,
      default: 'Present'
    },
    remarks: {
      type: String,
      trim: true,
      default: ''
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    indexes: [
      { fields: { student: 1, subject: 1, date: 1 }, options: { unique: true } }
    ]
  }
);

module.exports = AttendanceRecord;
