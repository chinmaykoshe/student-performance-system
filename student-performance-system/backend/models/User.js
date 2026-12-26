const { createFirestoreModel } = require('../utils/firestoreModel');

const User = createFirestoreModel(
  'User',
  'users',
  {
    name: {
      type: String,
      required: [true, 'Please add a name'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Please add an email'],
      unique: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Please add a valid email'
      ],
      lowercase: true
    },
    password: {
      type: String,
      required: [true, 'Please add a password'],
      select: false
    },
    role: {
      type: String,
      enum: ['admin', 'faculty', 'student'],
      default: 'student'
    },
    googleId: {
      type: String,
      default: null
    },
    resetPasswordToken: {
      type: String,
      default: null
    },
    resetPasswordExpire: {
      type: Date,
      default: null
    },
    blockedUsers: [{
      type: 'ObjectId',
      ref: 'User'
    }],
    department: {
      type: 'ObjectId',
      ref: 'Department',
      default: null
    },
    assignedSubjects: [{
      type: 'ObjectId',
      ref: 'Subject'
    }],
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    methods: {
      matchPassword: async function (enteredPassword) {
        return enteredPassword === this.password;
      }
    }
  }
);

module.exports = User;
