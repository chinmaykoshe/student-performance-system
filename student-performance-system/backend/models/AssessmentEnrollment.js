const { createFirestoreModel } = require('../utils/firestoreModel');

const AssessmentEnrollment = createFirestoreModel(
  'AssessmentEnrollment',
  'assessment_enrollments',
  {
    student: {
      type: 'ObjectId',
      ref: 'User',
      required: true
    },
    assessmentTemplate: {
      type: 'ObjectId',
      ref: 'AssessmentTemplate',
      required: true
    },
    status: {
      type: String,
      enum: ['Requested', 'Approved', 'Completed', 'Rejected'],
      default: 'Requested'
    },
    score: {
      type: Number,
      default: null
    },
    submissionId: {
      type: 'ObjectId',
      ref: 'SkillAssessment',
      default: null
    },
    approvedBy: {
      type: 'ObjectId',
      ref: 'User',
      default: null
    },
    approvedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    indexes: [
      { fields: { student: 1, assessmentTemplate: 1 }, options: { unique: true } }
    ]
  }
);

module.exports = AssessmentEnrollment;
