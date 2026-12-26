const { createFirestoreModel } = require('../utils/firestoreModel');

const Department = createFirestoreModel(
  'Department',
  'departments',
  {
    name: {
      type: String,
      required: [true, 'Please add a department name'],
      unique: true,
      trim: true
    },
    code: {
      type: String,
      required: [true, 'Please add a department code'],
      unique: true,
      uppercase: true,
      trim: true
    },
    description: {
      type: String,
      default: ''
    },
    headOfDepartment: {
      type: 'ObjectId',
      ref: 'User',
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }
);

module.exports = Department;
