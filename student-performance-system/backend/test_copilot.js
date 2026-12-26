const axios = require('axios');
require('dotenv').config();

async function testCopilot() {
  const apiKey = process.env.GEMINI_API_KEY;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  
  const systemPrompt = `You are PredictEdu Copilot, a highly intelligent and helpful AI academic assistant.
Your goal is to answer questions for students, faculty, or administrators using this Student Performance Prediction System.

Live System Database Context:
- Total Registered Students: 12
- Total Academic Subjects: 10
- Total Active Courses: 4
- Total Departments: 3

User Role: student
User Name: Alice
Personal Student Profile Context (You are speaking to this specific user!):
- Internal Marks: 75/100
- Assignment Marks: 80/100
- Attendance: 85%
- Previous CGPA: 8.5
- AI Prediction Status: Pass
- Study Hours: 5/day
Use this data strictly when they ask questions about their own performance or scores.

Conversation History:

User: what do i need to improve
Copilot:`;

  const payload = {
    contents: [{ parts: [{ text: systemPrompt }] }],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1000
    }
  };

  try {
    const response = await axios.post(url, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 15000
    });
    console.log("SUCCESS");
    console.log(response.data?.candidates?.[0]?.content?.parts?.[0]?.text);
  } catch (error) {
    console.error("ERROR:");
    console.error(error.response?.data || error.message);
  }
}

testCopilot();
