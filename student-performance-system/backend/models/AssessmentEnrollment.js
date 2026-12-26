const mongoose = require('mongoose');

const AssessmentEnrollmentSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assessmentTemplate: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AssessmentTemplate',
    required: true
  },
  status: {
    type: String,
    enum: ['Requested', 'Approved', 'Completed', 'Rejected'],
    default: 'Requested'
  },
  // Stored result after completion
  score: {
    type: Number,
    default: null
  },
  submissionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SkillAssessment',
    default: null
  },
  // Faculty who approved / assigned this
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  approvedAt: {
    type: Date,
    default: null
  }
}, { timestamps: true });

// One enrollment per student per template
AssessmentEnrollmentSchema.index({ student: 1, assessmentTemplate: 1 }, { unique: true });

module.exports = mongoose.model('AssessmentEnrollment', AssessmentEnrollmentSchema);
