// Local development service for Aashu. Run on a trusted computer.
const express = require('express');
const path = require('node:path');
const app = express();
app.use(express.json({limit:'64kb'}));
app.get('/herdcare-service', (req,res) => res.json({configured:!!process.env.GEMINI_API_KEY}));
app.post('/chat', async (req,res) => {
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({error:'AI provider key is not configured'});
  const {message, contents, language, systemInstruction} = req.body || {};
  if (typeof message !== 'string' || !message.trim() || message.length > 4000)
    return res.status(400).json({error:'A message of up to 4000 characters is required'});
  const history = Array.isArray(contents) ? contents.slice(-16).filter(x=>x && ['user','model'].includes(x.role) && Array.isArray(x.parts)).map(x=>({
    role:x.role, parts:[{text:x.parts.map(p=>typeof p.text==='string'?p.text:'').join(' ').slice(0,4000)}]
  })) : [{role:'user',parts:[{text:message}]}];
  const instruction = 'You are Aashu, an animal care record assistant. Use provided records when relevant. Do not diagnose, prescribe or give medication doses. Recommend a veterinarian for urgent symptoms. Reply in the requested language. ' +
    (typeof systemInstruction==='string'?systemInstruction.slice(0,12000):'') + ' Language: ' + String(language||'en').slice(0,10);
  const model=process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  try {
    const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
      method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
      body:JSON.stringify({systemInstruction:{parts:[{text:instruction}]},contents:history}),
      signal:AbortSignal.timeout(30000)
    });
    if(!response.ok) return res.status(502).json({error:'AI provider returned '+response.status});
    const data=await response.json();
    const reply=data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
    if(!reply) return res.status(502).json({error:'AI provider returned no text'});
    res.json({reply});
  } catch { res.status(502).json({error:'AI provider unavailable'}); }
});
app.use(express.static(path.join(__dirname)));
const port=Number(process.env.PORT || 3000);
app.listen(port,'127.0.0.1',()=>console.log('HerdCare local service: http://localhost:'+port));
