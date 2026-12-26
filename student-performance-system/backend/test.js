const axios = require('axios');
require('dotenv').config();

async function testGemini() {
  const apiKey = process.env.GEMINI_API_KEY;
  console.log('Testing Gemini API with key starting with:', apiKey ? apiKey.substring(0, 5) + '...' : 'undefined');

  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    console.error('Error: No valid API key found in .env');
    return;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${apiKey}`;
  const payload = {
    contents: [{ parts: [{ text: "Respond with the word 'SUCCESS' if you can read this." }] }],
    generationConfig: {
      maxOutputTokens: 10
    }
  };

  try {
    console.log('Sending request to Gemini...');
    const response = await axios.post(url, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });
    
    const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    console.log('\n✅ SUCCESS! API Key is valid and working.');
    console.log('AI Response:', text);
    console.log('\n--- RAW RESPONSE DATA ---');
    console.log(JSON.stringify(response.data, null, 2));
  } catch (err) {
    console.error('\n❌ ERROR: Failed to connect to Gemini API.');
    if (err.response) {
      console.error('Status Code:', err.response.status);
      console.error('Error Details:', JSON.stringify(err.response.data, null, 2));
    } else {
      console.error('Message:', err.message);
    }
  }
}

testGemini();
