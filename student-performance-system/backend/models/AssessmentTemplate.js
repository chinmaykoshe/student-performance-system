const { createFirestoreModel } = require('../utils/firestoreModel');

const AssessmentTemplate = createFirestoreModel(
  'AssessmentTemplate',
  'assessment_templates',
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    createdBy: {
      type: 'ObjectId',
      ref: 'User',
      required: true
    },
    questions: [
      {
        question: { type: String, required: true },
        options: [{ type: String, required: true }],
        correctOption: { type: String, required: true }
      }
    ]
  },
  {
    timestamps: true
  }
);

module.exports = AssessmentTemplate;
