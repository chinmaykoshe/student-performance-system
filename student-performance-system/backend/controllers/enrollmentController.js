const AssessmentEnrollment = require('../models/AssessmentEnrollment');
const AssessmentTemplate = require('../models/AssessmentTemplate');
const User = require('../models/User');

// ─── Student: Request enrollment ─────────────────────────────────────────────
// @route POST /api/enrollments/request
// @access Private (Student)
exports.requestEnrollment = async (req, res) => {
  try {
    const { assessmentTemplateId } = req.body;
    if (!assessmentTemplateId) {
      return res.status(400).json({ success: false, error: 'Assessment template ID is required.' });
    }

    const template = await AssessmentTemplate.findById(assessmentTemplateId);
    if (!template) {
      return res.status(404).json({ success: false, error: 'Assessment template not found.' });
    }

    // Check if already enrolled
    const existing = await AssessmentEnrollment.findOne({
      student: req.user._id,
      assessmentTemplate: assessmentTemplateId
    });
    if (existing) {
      return res.status(400).json({ success: false, error: 'You have already requested or enrolled in this assessment.' });
    }

    const enrollment = await AssessmentEnrollment.create({
      student: req.user._id,
      assessmentTemplate: assessmentTemplateId,
      status: 'Requested'
    });

    await enrollment.populate('assessmentTemplate', 'title questions');

    res.status(201).json({ success: true, data: enrollment });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── Student: Get my enrollments ─────────────────────────────────────────────
// @route GET /api/enrollments/my
// @access Private (Student)
exports.getMyEnrollments = async (req, res) => {
  try {
    const enrollments = await AssessmentEnrollment.find({ student: req.user._id })
      .populate('assessmentTemplate', 'title questions createdAt')
      .sort('-createdAt');

    res.status(200).json({ success: true, count: enrollments.length, data: enrollments });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── Faculty/Admin: Get all enrollments ─────────────────────────────────────
// @route GET /api/enrollments/all
// @access Private (Faculty, Admin)
exports.getAllEnrollments = async (req, res) => {
  try {
    const enrollments = await AssessmentEnrollment.find({})
      .populate('student', 'name email')
      .populate('assessmentTemplate', 'title questions')
      .populate('approvedBy', 'name')
      .sort('-createdAt');

    res.status(200).json({ success: true, count: enrollments.length, data: enrollments });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── Faculty/Admin: Approve or Reject enrollment ────────────────────────────
// @route PUT /api/enrollments/:id/status
// @access Private (Faculty, Admin)
exports.updateEnrollmentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Status must be Approved or Rejected.' });
    }

    const enrollment = await AssessmentEnrollment.findById(req.params.id);
    if (!enrollment) {
      return res.status(404).json({ success: false, error: 'Enrollment not found.' });
    }

    enrollment.status = status;
    enrollment.approvedBy = req.user._id;
    enrollment.approvedAt = new Date();
    await enrollment.save();

    await enrollment.populate('student', 'name email');
    await enrollment.populate('assessmentTemplate', 'title');

    res.status(200).json({ success: true, data: enrollment });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── Faculty/Admin: Directly assign assessment to student ───────────────────
// @route POST /api/enrollments/assign
// @access Private (Faculty, Admin)
exports.assignAssessment = async (req, res) => {
  try {
    const { studentId, assessmentTemplateId } = req.body;
    if (!studentId || !assessmentTemplateId) {
      return res.status(400).json({ success: false, error: 'Student ID and Assessment Template ID are required.' });
    }

    const student = await User.findById(studentId);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ success: false, error: 'Student not found.' });
    }

    const template = await AssessmentTemplate.findById(assessmentTemplateId);
    if (!template) {
      return res.status(404).json({ success: false, error: 'Assessment template not found.' });
    }

    // Upsert — update if exists, create if not
    const enrollment = await AssessmentEnrollment.findOneAndUpdate(
      { student: studentId, assessmentTemplate: assessmentTemplateId },
      {
        student: studentId,
        assessmentTemplate: assessmentTemplateId,
        status: 'Approved',
        approvedBy: req.user._id,
        approvedAt: new Date()
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await enrollment.populate('student', 'name email');
    await enrollment.populate('assessmentTemplate', 'title');

    res.status(200).json({ success: true, data: enrollment });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── Faculty/Admin: Remove / de-assign enrollment ───────────────────────────
// @route DELETE /api/enrollments/:id
// @access Private (Faculty, Admin)
exports.removeEnrollment = async (req, res) => {
  try {
    const enrollment = await AssessmentEnrollment.findById(req.params.id);
    if (!enrollment) {
      return res.status(404).json({ success: false, error: 'Enrollment not found.' });
    }

    await enrollment.deleteOne();
    res.status(200).json({ success: true, data: {} });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};
