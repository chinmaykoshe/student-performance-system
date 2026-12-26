const { createFirestoreModel } = require('../utils/firestoreModel');

const Student = createFirestoreModel(
  'Student',
  'students',
  {
    rollNumber: {
      type: String,
      required: [true, 'Please add a unique roll number'],
      unique: true,
      trim: true,
      uppercase: true
    },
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
    department: {
      type: 'ObjectId',
      ref: 'Department',
      required: [true, 'Please select a department']
    },
    course: {
      type: 'ObjectId',
      ref: 'Course',
      required: [true, 'Please select a course']
    },
    academicYear: {
      type: 'ObjectId',
      ref: 'AcademicYear',
      required: [true, 'Please select an academic year']
    },
    semester: {
      type: 'ObjectId',
      ref: 'Semester',
      required: [true, 'Please select a semester']
    },
    division: {
      type: String,
      default: 'A'
    },
    enrolledSubjects: [{
      type: 'ObjectId',
      ref: 'Subject'
    }],
    attendancePercentage: {
      type: Number,
      required: [true, 'Please specify attendance percentage'],
      min: [0, 'Attendance cannot be negative'],
      max: [100, 'Attendance cannot exceed 100%']
    },
    assignmentMarks: {
      type: Number,
      required: [true, 'Please specify assignment marks'],
      min: [0, 'Marks cannot be negative'],
      max: [100, 'Marks cannot exceed 100']
    },
    internalMarks: {
      type: Number,
      required: [true, 'Please specify internal marks'],
      min: [0, 'Marks cannot be negative'],
      max: [100, 'Marks cannot exceed 100']
    },
    previousCGPA: {
      type: Number,
      required: [true, 'Please specify previous semester CGPA'],
      min: [0, 'CGPA cannot be negative'],
      max: [10, 'CGPA cannot exceed 10']
    },
    studyHours: {
      type: Number,
      required: [true, 'Please specify daily study hours'],
      min: [0, 'Study hours cannot be negative'],
      max: [24, 'Study hours cannot exceed 24']
    },
    backlogs: {
      type: Number,
      required: [true, 'Please specify number of backlogs'],
      min: [0, 'Backlogs cannot be negative']
    },
    prediction: {
      result: {
        type: String,
        enum: ['Pass', 'Fail', 'Pending'],
        default: 'Pending'
      },
      confidence: {
        type: Number,
        default: 0
      },
      suggestions: {
        type: Array,
        default: []
      },
      predictedAt: {
        type: Date
      }
    },
    assignedFaculty: {
      type: 'ObjectId',
      ref: 'User',
      default: null
    },
    isFlagged: {
      type: Boolean,
      default: false
    },
    flagReason: {
      type: String,
      default: ''
    },
    roadmapMilestones: [
      {
        title: { type: String, required: true },
        completed: { type: Boolean, default: false },
        addedAt: { type: Date, default: Date.now }
      }
    ],
    createdAt: {
      type: Date,
      default: Date.now
    }
  }
);

module.exports = Student;
