const { createFirestoreModel } = require('../utils/firestoreModel');

const Semester = createFirestoreModel(
  'Semester',
  'semesters',
  {
    name: {
      type: String,
      required: [true, 'Please specify the semester name (e.g., Semester 1)'],
      trim: true
    },
    number: {
      type: Number,
      required: true
    },
    academicYear: {
      type: 'ObjectId',
      ref: 'AcademicYear',
      required: true
    },
    course: {
      type: 'ObjectId',
      ref: 'Course',
      required: true
    },
    isActive: {
      type: Boolean,
      default: true
    },
    startDate: {
      type: Date
    },
    endDate: {
      type: Date
    }
  },
  {
    indexes: [
      { fields: { number: 1, academicYear: 1, course: 1 }, options: { unique: true } }
    ]
  }
);

module.exports = Semester;
