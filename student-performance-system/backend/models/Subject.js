const { createFirestoreModel } = require('../utils/firestoreModel');

const Subject = createFirestoreModel(
  'Subject',
  'subjects',
  {
    name: {
      type: String,
      required: [true, 'Please add a subject name'],
      trim: true
    },
    code: {
      type: String,
      required: [true, 'Please add a subject code'],
      uppercase: true,
      trim: true
    },
    course: {
      type: 'ObjectId',
      ref: 'Course',
      required: true
    },
    semesterNumber: {
      type: Number,
      required: true
    },
    type: {
      type: String,
      enum: ['Theory', 'Practical', 'Project'],
      default: 'Theory'
    },
    credits: {
      type: Number,
      required: true,
      min: 1
    },
    maxInternalMarks: {
      type: Number,
      default: 40
    },
    maxExternalMarks: {
      type: Number,
      default: 60
    },
    maxTotalMarks: {
      type: Number,
      default: 100
    },
    isActive: {
      type: Boolean,
      default: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    indexes: [
      { fields: { code: 1, course: 1 }, options: { unique: true } }
    ]
  }
);

module.exports = Subject;
