const axios = require('axios');
require('dotenv').config();

async function listModels() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY_HERE') {
    console.error('Error: No valid API key found in .env');
    return;
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;

  try {
    const response = await axios.get(url);
    const models = response.data.models;
    console.log('✅ Models available with your API key:');
    models.forEach(m => {
        if(m.name.includes('gemini')) {
            console.log(`- ${m.name}`);
        }
    });
  } catch (err) {
    console.error('❌ ERROR: Failed to list models.');
    if (err.response) {
      console.error(JSON.stringify(err.response.data, null, 2));
    } else {
      console.error(err.message);
    }
  }
}

listModels();
