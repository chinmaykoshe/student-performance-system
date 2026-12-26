const { createFirestoreModel } = require('../utils/firestoreModel');

const SkillAssessment = createFirestoreModel(
  'SkillAssessment',
  'skill_assessments',
  {
    user: {
      type: 'ObjectId',
      ref: 'User',
      required: true
    },
    category: {
      type: String,
      required: true
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },
    answers: [
      {
        question: {
          type: String,
          required: true
        },
        selectedOption: {
          type: String,
          required: true
        },
        correctOption: {
          type: String,
          required: true
        },
        isCorrect: {
          type: Boolean,
          required: true
        }
      }
    ],
    createdAt: {
      type: Date,
      default: Date.now
    }
  }
);

module.exports = SkillAssessment;
