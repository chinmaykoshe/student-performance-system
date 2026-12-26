const axios = require('axios');
const Student = require('../models/Student');
const SkillAssessment = require('../models/SkillAssessment');
const Subject = require('../models/Subject');
const Course = require('../models/Course');
const Department = require('../models/Department');
const Faculty = require('../models/Faculty');
const AssessmentTemplate = require('../models/AssessmentTemplate');
const { canUseTokens, recordUsage, getUsage } = require('../utils/tokenTracker');

// ─── Gemini API helper ────────────────────────────────────────────────────────
/**
 * Call Gemini and return { text, tokensUsed }.
 * Throws on API error so callers can fall back gracefully.
 */
// List of candidate models to try in sequence if one is unavailable or hits token limits
const CANDIDATE_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-pro-latest'
];

/**
 * Call Gemini with dynamic model fallback.
 * Loops through CANDIDATE_MODELS until one responds with valid text.
 */
const callGemini = async (prompt, customConfig = {}) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    throw new Error('Gemini API key is not configured');
  }

  let lastError = null;

  for (const model of CANDIDATE_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: customConfig.temperature || 0.2,
          maxOutputTokens: customConfig.maxOutputTokens || 2000
        }
      };

      const response = await axios.post(url, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 12000
      });

      const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        const tokensUsed = response.data?.usageMetadata?.totalTokenCount || 0;
        return { text, tokensUsed, modelUsed: model };
      }
    } catch (err) {
      console.warn(`[Gemini API] Model '${model}' failed/rejected prompt: ${err.message}. Trying next candidate...`);
      lastError = err;
    }
  }

  throw lastError || new Error('All candidate Gemini models failed to generate content.');
};

// ─── Shared limit-check helper ────────────────────────────────────────────────
function limitDenied(res, check, usage) {
  return res.status(429).json({
    success: false,
    limitExceeded: true,
    reason: check.reason,
    error: check.message,
    usage
  });
}

// ─── GET /api/ai/usage ────────────────────────────────────────────────────────
// @desc    Return current token usage for the logged-in user
// @access  Private (Student / Faculty / Admin)
exports.getTokenUsage = (req, res) => {
  const usage = getUsage(req.user._id.toString());
  res.status(200).json({ success: true, usage });
};

// In-memory cache for AI Career Counseling responses
// Key: studentEmail -> { hash: string, data: object, timestamp: number }
const counselCache = new Map();

// ─── POST /api/ai/counsel ─────────────────────────────────────────────────────
// @desc    AI Career Recommendations with Smart Data Fingerprint Caching
// @access  Private (Student)
exports.getCareerCounsel = async (req, res) => {
  const userId = req.user._id.toString();

  try {
    const student = await Student.findOne({ email: req.user.email }).populate('department');
    if (!student) {
      return res.status(404).json({ success: false, error: 'Student profile not found' });
    }

    const assessments       = await SkillAssessment.find({ user: req.user._id });
    const assessmentDetails = assessments.map(a => `${a.category}:${a.score}`).sort().join('|') || 'None';

    // Compute a unique data fingerprint based on student metrics
    const dataFingerprint = `${student.email}_cgpa:${student.previousCGPA}_att:${student.attendancePercentage}_int:${student.internalMarks}_ass:${student.assignmentMarks}_hrs:${student.studyHours}_pred:${student.prediction?.result}_skills:${assessmentDetails}`;

    const forceRefresh = req.body?.forceRefresh || req.query?.refresh === 'true';
    const cachedEntry  = counselCache.get(student.email);

    // If data is unchanged and no force refresh requested, return cached response (0 API Tokens)
    if (!forceRefresh && cachedEntry && cachedEntry.hash === dataFingerprint) {
      console.log(`[AI Counselor Cache HIT] Returning cached guidance for ${student.email} (Data unchanged, 0 tokens consumed).`);
      const updatedUsage = getUsage(userId);
      return res.status(200).json({
        success: true,
        data: cachedEntry.data,
        tokensUsed: 0,
        usage: updatedUsage,
        cached: true
      });
    }

    // Check token limits before calling Gemini API
    const check = canUseTokens(userId);
    const usage = getUsage(userId);
    const useOfflineFallback = !check.allowed;

    // Detailed prompt — allow comprehensive output
    const prompt = `You are an academic career counselor. Respond ONLY in raw JSON (no markdown, no extra text).
Student: ${student.department?.name || 'Computer Science'}, Semester ${student.semester}, CGPA ${student.previousCGPA}/10, Skills: ${assessmentDetails}, Status: ${student.prediction?.result || 'N/A'}.
Return exactly:
{"strengths":["<2 key strengths>"],"gaps":["<2 key gaps>"],"careerPaths":[{"role":"<role>","match":"<pct>%","reason":"<1 sentence>"},{"role":"<role>","match":"<pct>%","reason":"<1 sentence>"}],"roadmapSteps":["<step1>","<step2>","<step3>"]}`;

    let guidanceJson = null;
    let tokensUsed   = 0;

    try {
      if (useOfflineFallback) throw new Error('Token limit reached, using offline counselor fallback.');
      const result = await callGemini(prompt);
      tokensUsed   = result.tokensUsed;
      const clean  = result.text.replace(/```(json)?/gi, '').trim();
      guidanceJson = JSON.parse(clean);
      recordUsage(userId, tokensUsed);
    } catch (geminiError) {
      console.warn('Gemini counsel fallback:', geminiError.message);

      const isGoodCgpa = student.previousCGPA >= 8.0;
      const avgScore   = assessments.length > 0
        ? assessments.reduce((s, a) => s + a.score, 0) / assessments.length
        : 50;
      
      const deptName = student.department?.name || '';

      guidanceJson = {
        strengths: [
          isGoodCgpa ? `Strong academic consistency (CGPA ${student.previousCGPA})` : 'Active learner with consistent participation',
          avgScore >= 75 ? 'Strong core technical comprehension' : 'Dedicated to learning new frameworks'
        ],
        gaps: [
          student.attendancePercentage < 75
            ? `Low attendance (${student.attendancePercentage}%) affecting classroom learning`
            : 'Needs more hands-on project experience',
          avgScore < 70 ? 'Improve programming proficiency scores' : 'Deeper command over design patterns'
        ],
        careerPaths: [
          { role: deptName.includes('MCA') ? 'Full-Stack Developer' : 'Software Engineer', match: avgScore >= 80 ? '92%' : '78%', reason: 'Matches department profile and academic performance.' },
          { role: 'Cloud Architect / DevOps Engineer', match: isGoodCgpa ? '85%' : '70%', reason: 'Good foundation in system configurations and frameworks.' }
        ],
        roadmapSteps: [
          'Enroll in an advanced web framework course (React / Spring Boot / Node.js).',
          'Complete a capstone project and publish it on GitHub.',
          'Practise algorithms weekly to strengthen problem-solving skills.'
        ]
      };
    }

    // Save generated guidance in cache keyed by data fingerprint
    counselCache.set(student.email, {
      hash: dataFingerprint,
      data: guidanceJson,
      timestamp: Date.now()
    });

    const updatedUsage = getUsage(userId);
    res.status(200).json({ success: true, data: guidanceJson, tokensUsed, usage: updatedUsage, cached: false });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── POST /api/ai/interview ───────────────────────────────────────────────────
// @desc    Mock Interview Chat
// @access  Private (Student)
exports.conductMockInterview = async (req, res) => {
  const userId = req.user._id.toString();
  const check  = canUseTokens(userId);
  const usage  = getUsage(userId);

  if (!check.allowed) return limitDenied(res, check, usage);

  try {
    const { role, chatHistory, userMessage } = req.body;

    if (!role || !userMessage) {
      return res.status(400).json({ success: false, error: 'Target role and message are required' });
    }

    // Compact prompt — trim history to last 3 exchanges to save tokens
    const recentHistory = (chatHistory || []).slice(-6);
    const historyPrompt = recentHistory
      .map(c => `${c.role === 'user' ? 'Student' : 'Interviewer'}: ${c.message}`)
      .join('\n');

    const prompt = `You are a technical interviewer for role: "${role}". Provide a detailed, constructive, and encouraging review of the student's last answer, then ask ONE new technical question.
History:
${historyPrompt}
Student: ${userMessage}
Interviewer:`;

    let responseText = '';
    let tokensUsed   = 0;

    try {
      const result = await callGemini(prompt);
      responseText = result.text;
      tokensUsed   = result.tokensUsed;
      recordUsage(userId, tokensUsed);
    } catch (err) {
      console.warn('Gemini interview fallback:', err.message);
      const mockQuestions = [
        'Can you explain the difference between virtual DOM and real DOM in React?',
        'What is the event loop in Node.js and how does it handle async code?',
        'How do you secure a REST API against common vulnerabilities like CSRF?',
        'When would you choose MongoDB over a relational database?',
        'How would you optimize load time for a heavy web application?'
      ];
      const idx    = Math.min(Math.floor((chatHistory || []).length / 2), mockQuestions.length - 1);
      responseText = `*[Offline Mode: Unable to reach AI evaluator]*\n\nLet's move on to the next practice question:\n\n${mockQuestions[idx]}`;
    }

    const updatedUsage = getUsage(userId);
    res.status(200).json({ success: true, response: responseText, tokensUsed, usage: updatedUsage });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── POST /api/ai/ats-score ───────────────────────────────────────────────────
// @desc    ATS Resume Keyword Analysis
// @access  Private (Student)
exports.analyzeATSResume = async (req, res) => {
  const userId = req.user._id.toString();
  const check  = canUseTokens(userId);
  const usage  = getUsage(userId);

  if (!check.allowed) return limitDenied(res, check, usage);

  try {
    const { jobDescription, skills, milestones } = req.body;

    if (!jobDescription) {
      return res.status(400).json({ success: false, error: 'Job description is required' });
    }

    const skillList     = skills     ? skills.join(', ')                     : 'None';
    const milestoneList = milestones ? milestones.map(m => m.title).join(', ') : 'None';

    // Comprehensive prompt
    const prompt = `ATS evaluator. Respond ONLY in raw JSON (no markdown).
Job: "${jobDescription}"
Skills: "${skillList}"
Milestones: "${milestoneList}"
Return exactly:
{"matchScore":<0-100>,"missingKeywords":["<kw1>","<kw2>"],"optimizationTips":["<tip1>","<tip2>"]}`;

    let resultJson = null;
    let tokensUsed = 0;

    try {
      const result = await callGemini(prompt);
      tokensUsed   = result.tokensUsed;
      const clean  = result.text.replace(/```(json)?/gi, '').trim();
      resultJson   = JSON.parse(clean);
      recordUsage(userId, tokensUsed);
    } catch (err) {
      console.warn('Gemini ATS fallback:', err.message);

      const jdUpper          = jobDescription.toUpperCase();
      const techStack        = ['REACT', 'NODE', 'DOCKER', 'KUBERNETES', 'MONGODB', 'EXPRESS', 'PYTHON', 'JAVASCRIPT', 'TYPESCRIPT', 'AWS', 'GIT'];
      const detected         = [];
      const missing          = [];

      techStack.forEach(tech => {
        if (jdUpper.includes(tech)) {
          (skillList.toUpperCase().includes(tech) || milestoneList.toUpperCase().includes(tech))
            ? detected.push(tech)
            : missing.push(tech);
        }
      });

      resultJson = {
        matchScore:       Math.min(40 + detected.length * 12, 96),
        missingKeywords:  missing.slice(0, 2).length > 0 ? missing.slice(0, 2) : ['CI/CD pipelines', 'TypeScript'],
        optimizationTips: [
          'Add exact matching keywords from the job description to your project summary.',
          'Quantify technical outcomes with numbers (e.g. "reduced load time by 30%").'
        ]
      };
    }

    const updatedUsage = getUsage(userId);
    res.status(200).json({ success: true, data: resultJson, tokensUsed, usage: updatedUsage });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

// ─── POST /api/ai/generate-assessment ─────────────────────────────────────────
// @desc    Generate MCQs for an Assessment Template using Gemini
// @access  Private (Faculty, Admin)
exports.generateAssessment = async (req, res) => {
  const userId = req.user._id.toString();
  const { topic, questionCount = 5, difficulty = 'Intermediate' } = req.body;

  if (!topic) {
    return res.status(400).json({ success: false, error: 'Topic is required to generate assessment' });
  }

  // Enforce AI token limits
  const check = canUseTokens(userId, 500);
  if (!check.allowed) return limitDenied(res, check, getUsage(userId));

  const prompt = `You are an expert academic evaluator. Create ${questionCount} multiple-choice questions about "${topic}". The difficulty level should be ${difficulty}.
Output ONLY valid JSON. No markdown wrappers, no introductory text.
The JSON must be an array of objects. Each object must have the exact following keys:
"question": a string, the question text
"options": an array of 4 string options
"correctOption": a string. CRITICAL: This MUST be an exact character-for-character copy of one of the strings in the "options" array. Do not output 'A', 'B', etc.
`;

  try {
    const aiResponse = await callGemini(prompt);
    recordUsage(userId, aiResponse.tokensUsed);

    // Strip markdown formatting if the AI still adds it
    let jsonText = aiResponse.text.trim();
    if (jsonText.startsWith('\`\`\`json')) {
      jsonText = jsonText.substring(7);
    }
    if (jsonText.startsWith('\`\`\`')) {
      jsonText = jsonText.substring(3);
    }
    if (jsonText.endsWith('\`\`\`')) {
      jsonText = jsonText.substring(0, jsonText.length - 3);
    }
    jsonText = jsonText.trim();

    const questions = JSON.parse(jsonText);
    
    if (!Array.isArray(questions)) {
      throw new Error("AI did not return an array.");
    }

    res.status(200).json({ success: true, data: questions, tokensUsed: aiResponse.tokensUsed });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to generate assessment. Please try again or refine the topic.' });
  }
};

// @desc    General Copilot Chat (Gemini Integration)
// @route   POST /api/ai/chat
// @access  Private
exports.copilotChat = async (req, res) => {
  const userId = req.user._id.toString();
  const { message, history } = req.body;

  if (!message) {
    return res.status(400).json({ success: false, error: 'Please provide a message.' });
  }

  const check = canUseTokens(userId);
  const usage = getUsage(userId);
  if (!check.allowed) return limitDenied(res, check, usage);

  let studentCount = 0, subjectCount = 0, courseCount = 0, deptCount = 0;
  try {
    // Fetch live system stats to give Gemini contextual awareness of the database
    studentCount = await Student.countDocuments({});
    subjectCount = await Subject.countDocuments({});
    courseCount = await Course.countDocuments({});
    deptCount = await Department.countDocuments({});

    // Format conversation history for the prompt
    let conversationContext = '';
    if (history && Array.isArray(history)) {
      conversationContext = history.map(msg => 
        `${msg.sender === 'user' ? 'User' : 'Copilot'}: ${msg.text}`
      ).join('\n') + '\n';
    }

    let studentContext = '';
    if (req.user.role === 'student') {
      const currentStudent = await Student.findOne({ email: req.user.email })
        .populate('department', 'name')
        .populate('course', 'name')
        .populate('semester', 'name')
        .populate('enrolledSubjects', 'name code');

      if (currentStudent) {
        const subjectsList = currentStudent.enrolledSubjects?.map(s => s.name).join(', ') || 'N/A';
        const milestones = currentStudent.roadmapMilestones?.filter(m => m.completed).map(m => m.title).join(', ') || 'None';

        studentContext = `
Personal Student Profile Context (You are speaking directly to this student!):
- Full Name: ${currentStudent.name}
- Department: ${currentStudent.department?.name || 'Computer Applications'}
- Course: ${currentStudent.course?.name || 'Master of Computer Applications'}
- Semester: ${currentStudent.semester?.name || 'Semester 1'}
- Enrolled Subjects: ${subjectsList}
- Internal Marks: ${currentStudent.internalMarks}/100
- Assignment Marks: ${currentStudent.assignmentMarks}/100
- Attendance: ${currentStudent.attendancePercentage}%
- Previous CGPA: ${currentStudent.previousCGPA}/10.0
- AI Pass Prediction Status: ${currentStudent.prediction?.result || 'Pass'} (Confidence: ${currentStudent.prediction?.confidence || 90}%)
- Daily Study Hours: ${currentStudent.studyHours} hours/day
- Completed Learning Roadmap Goals: ${milestones}
`;
      }
    }

    let facultyContext = '';
    if (req.user.role === 'faculty' || req.user.role === 'admin') {
      // Always fetch all students with full details
      const allStudents = await Student.find({})
        .select('name rollNumber attendancePercentage internalMarks assignmentMarks previousCGPA studyHours backlogs prediction department')
        .populate('department', 'name')
        .limit(150);

      const studentDetails = allStudents.map(s =>
        `- ${s.name} (Roll: ${s.rollNumber}) | Dept: ${s.department?.name || 'N/A'} | Attendance: ${s.attendancePercentage}% | Internal: ${s.internalMarks}/100 | Assignment: ${s.assignmentMarks}/100 | CGPA: ${s.previousCGPA} | Study Hrs: ${s.studyHours}/day | AI Prediction: ${s.prediction?.result || 'Pending'} (${s.prediction?.confidence || 0}% confidence)`
      ).join('\n');

      // For admin, also fetch faculty, departments, courses, subjects, templates
      let adminExtras = '';
      if (req.user.role === 'admin') {
        const [allFaculty, allDepts, allCourses, allSubjects, allTemplates] = await Promise.all([
          Faculty.find({}).select('name email department'),
          Department.find({}).select('name code'),
          Course.find({}).select('name code'),
          Subject.find({}).select('name code'),
          AssessmentTemplate.find({}).populate('createdBy', 'name').select('title questions createdBy createdAt'),
        ]);

        const facultyList = allFaculty.map(f =>
          `- ${f.name} | Email: ${f.email} | Department: ${f.department}`
        ).join('\n') || 'No faculty records found';

        const deptList = allDepts.map(d => `- ${d.name} (${d.code || 'N/A'})`).join('\n') || 'None';
        const courseList = allCourses.map(c => `- ${c.name} (${c.code || 'N/A'})`).join('\n') || 'None';
        const subjectList = allSubjects.map(s => `- ${s.name} (${s.code || 'N/A'})`).join('\n') || 'None';
        const templateList = allTemplates.map(t =>
          `- "${t.title}" | ${t.questions.length} questions | Created by: ${t.createdBy?.name || 'Unknown'} | Date: ${new Date(t.createdAt).toLocaleDateString()}`
        ).join('\n') || 'No assessment templates yet';

        adminExtras = `
Faculty Directory (${allFaculty.length} faculty members):
${facultyList}

Departments (${allDepts.length} total):
${deptList}

Courses (${allCourses.length} total):
${courseList}

Subjects (${allSubjects.length} total):
${subjectList}

Assessment Templates (${allTemplates.length} total):
${templateList}
`;
      }

      facultyContext = `
Live Student Database (${allStudents.length} students — use this to answer ALL queries about student performance, attendance, predictions, or failures):
${studentDetails}
${adminExtras}`;
    }

    const rolePersona = req.user.role === 'admin'
      ? `You are PredictEdu Admin Intelligence, a powerful AI assistant for System Administrators.
You have COMPLETE access to the live database including all students, faculty, departments, courses, subjects, and assessment templates.
Answer ALL questions directly using the live data provided. NEVER say data is unavailable if it appears in the context below.
When asked about faculty, list them with their department and email. When asked about students, show their metrics. Be specific, direct, and data-driven.`
      : req.user.role === 'faculty'
      ? `You are PredictEdu Faculty Copilot, an AI assistant for faculty members.
You have live access to all student performance data. Answer queries about student performance, at-risk students, attendance patterns, and assessment results directly from the data provided.`
      : `You are PredictEdu Academic Copilot, an AI assistant for students.
Provide personalised, actionable academic guidance based on the student's profile data provided below.`;

    const systemPrompt = `${rolePersona}

Live System Database Context:
- Total Registered Students: ${studentCount}
- Total Academic Subjects: ${subjectCount}
- Total Active Courses: ${courseCount}
- Total Departments: ${deptCount}

User Role: ${req.user.role}
User Name: ${req.user.name}
${studentContext}
${facultyContext}

Conversation History:
${conversationContext}
User: ${message}
Copilot:`;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
      return res.status(200).json({ 
        success: true, 
        text: `I am running in offline mode because the Gemini API Key is not configured. However, I can read the system database. We currently have ${subjectCount} subjects, ${studentCount} students, and ${courseCount} courses registered in the database.`
      });
    }

    const { text, tokensUsed, modelUsed } = await callGemini(systemPrompt, {
      temperature: 0.7,
      maxOutputTokens: 2000
    });

    recordUsage(userId, tokensUsed);

    res.status(200).json({ success: true, text, modelUsed });
  } catch (error) {
    console.error('Copilot Chat Error Details:', error.response?.data || error.message);
    console.error('Full Error Object:', error);
    
    // Return a graceful 200 OK fallback if Gemini API is unreachable or key is invalid
    res.status(200).json({ 
      success: true, 
      text: `I am currently running in database-only fallback mode. We have ${subjectCount} subjects, ${studentCount} students, and ${courseCount} courses registered in our database. How can I help you with these records?`
    });
  }
};
