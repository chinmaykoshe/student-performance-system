const express = require('express');
const router = express.Router();
const {
  requestEnrollment,
  getMyEnrollments,
  getAllEnrollments,
  updateEnrollmentStatus,
  assignAssessment,
  removeEnrollment
} = require('../controllers/enrollmentController');
const { protect, authorize } = require('../middleware/authMiddleware');

// Student routes
router.post('/request', protect, authorize('student'), requestEnrollment);
router.get('/my', protect, authorize('student'), getMyEnrollments);

// Faculty / Admin routes
router.get('/all', protect, authorize('faculty', 'admin'), getAllEnrollments);
router.put('/:id/status', protect, authorize('faculty', 'admin'), updateEnrollmentStatus);
router.post('/assign', protect, authorize('faculty', 'admin'), assignAssessment);
router.delete('/:id', protect, authorize('faculty', 'admin'), removeEnrollment);

module.exports = router;
