const { createFirestoreModel } = require('../utils/firestoreModel');

const MarksRecord = createFirestoreModel(
  'MarksRecord',
  'marks_records',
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
    assessmentType: {
      type: String,
      enum: ['Internal 1', 'Internal 2', 'Assignment', 'Quiz', 'Practical', 'Viva', 'Mid Semester', 'End Semester', 'Project'],
      required: true
    },
    marksObtained: {
      type: Number,
      required: true,
      min: 0
    },
    maxMarks: {
      type: Number,
      required: true,
      min: 1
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
      { fields: { student: 1, subject: 1, assessmentType: 1 }, options: { unique: true } }
    ]
  }
);

module.exports = MarksRecord;
