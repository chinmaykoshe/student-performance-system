const { createFirestoreModel } = require('../utils/firestoreModel');

const AcademicYear = createFirestoreModel(
  'AcademicYear',
  'academic_years',
  {
    year: {
      type: String,
      required: [true, 'Please specify the academic year (e.g., 2024-2025)'],
      unique: true,
      trim: true
    },
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date,
      required: true
    },
    isCurrent: {
      type: Boolean,
      default: false
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    preSave: [
      async function () {
        if (this.isCurrent) {
          await AcademicYear.updateMany({ _id: { $ne: this._id } }, { isCurrent: false });
        }
      }
    ]
  }
);

module.exports = AcademicYear;
