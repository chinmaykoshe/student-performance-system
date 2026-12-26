import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send, Bot, User, Maximize2, Minimize2, Trash2, ChevronDown, BarChart2, Users, BookOpen, AlertTriangle, Zap } from 'lucide-react';
import GlassCard from './GlassCard';
import { useAuth, api } from '../context/AuthContext';

// Helper component to render clean formatted Markdown (bold, code, lists, line breaks)
const FormattedText = ({ text }) => {
  if (!text) return null;

  const lines = text.split('\n');

  return (
    <div className="space-y-1.5 leading-relaxed text-xs">
      {lines.map((line, lineIdx) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed === '--' || trimmed === '---') return <div key={lineIdx} className="h-0.5" />;

        // Handle headers
        const isHeader = trimmed.startsWith('#');
        if (isHeader) {
          const headerText = trimmed.replace(/^#+\s*/, '');
          return (
            <h5 key={lineIdx} className="font-bold text-xs text-brand-600 dark:text-brand-400 mt-2 border-b border-brand-500/20 pb-0.5">
              {headerText}
            </h5>
          );
        }

        // Handle bullet points
        const isBullet = trimmed.startsWith('•') || trimmed.startsWith('* ') || trimmed.startsWith('- ');
        const cleanLine = isBullet ? trimmed.replace(/^([•*-]\s*)/, '') : line;

        // Process inline formatting (**bold**, `code`)
        const parseInline = (str) => {
          const parts = [];
          let remaining = str;
          let keyCounter = 0;

          while (remaining) {
            const boldMatch = remaining.match(/\*\*(.*?)\*\*/);
            const codeMatch = remaining.match(/`(.*?)`/);

            let firstMatch = null;
            let matchType = null;

            if (boldMatch && codeMatch) {
              if (boldMatch.index < codeMatch.index) { firstMatch = boldMatch; matchType = 'bold'; }
              else { firstMatch = codeMatch; matchType = 'code'; }
            } else if (boldMatch) { firstMatch = boldMatch; matchType = 'bold'; }
            else if (codeMatch) { firstMatch = codeMatch; matchType = 'code'; }

            if (!firstMatch) { parts.push(<span key={keyCounter++}>{remaining}</span>); break; }
            if (firstMatch.index > 0) parts.push(<span key={keyCounter++}>{remaining.slice(0, firstMatch.index)}</span>);

            if (matchType === 'bold') {
              parts.push(<strong key={keyCounter++} className="font-bold text-slate-900 dark:text-white">{firstMatch[1]}</strong>);
            } else if (matchType === 'code') {
              parts.push(
                <code key={keyCounter++} className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-brand-600 dark:text-brand-400 font-mono text-[10px]">
                  {firstMatch[1]}
                </code>
              );
            }
            remaining = remaining.slice(firstMatch.index + firstMatch[0].length);
          }
          return parts;
        };

        if (isBullet) {
          return (
            <div key={lineIdx} className="flex items-start space-x-2 pl-1">
              <span className="text-brand-500 font-bold mt-0.5">•</span>
              <div className="flex-1">{parseInline(cleanLine)}</div>
            </div>
          );
        }
        return <div key={lineIdx}>{parseInline(line)}</div>;
      })}
    </div>
  );
};

// Role-specific prompt categories
const FACULTY_PROMPT_GROUPS = [
  {
    label: 'At-Risk Students',
    icon: AlertTriangle,
    color: 'rose',
    prompts: [
      { label: 'Who is likely to fail?', value: 'Which students are most likely to fail based on their AI prediction and academic performance?' },
      { label: 'Low attendance students', value: 'List all students with attendance below 75% and what actions I should take.' },
      { label: 'Low marks students', value: 'Which students have internal marks below 40? Give me a detailed breakdown.' },
    ]
  },
  {
    label: 'Performance Analytics',
    icon: BarChart2,
    color: 'indigo',
    prompts: [
      { label: 'Class overview', value: 'Give me a complete performance overview of all students in the database, including averages for attendance, marks, and CGPA.' },
      { label: 'Top performers', value: 'Who are the top 5 performing students based on CGPA, internal marks, and AI prediction?' },
      { label: 'Improvement trends', value: 'Which students need the most urgent intervention to improve their academic standing?' },
    ]
  },
  {
    label: 'Teaching Strategies',
    icon: BookOpen,
    color: 'emerald',
    prompts: [
      { label: 'Engagement strategy', value: 'What are the best strategies to improve student engagement and attendance in my class?' },
      { label: 'How AI predicts', value: 'Explain how the AI prediction model works and what factors influence the Pass/Fail prediction most heavily.' },
      { label: 'Assessment tips', value: 'Give me tips on designing effective MCQ assessments that accurately gauge student understanding.' },
    ]
  }
];

const STUDENT_PROMPTS = [
  { label: "What do I need to improve?", value: "Based on my profile, what are the specific areas I need to improve most urgently?" },
  { label: "My scores & prediction", value: "What are my internal marks, CGPA, and what is my AI pass/fail prediction?" },
  { label: "Attendance advice", value: "What is my attendance percentage and how does it affect my prediction? Give me advice." },
  { label: "Career path suggestion", value: "Based on my academic profile, what career paths would suit me best?" },
];

const ADMIN_PROMPTS = [
  { label: "List all faculty", value: "List all faculty members with their department and email address." },
  { label: "At-risk students", value: "Which students are predicted to fail? List them with their attendance, marks, and CGPA." },
  { label: "System overview", value: "Give me a complete system overview: total students, faculty, departments, courses, subjects, and assessment templates." },
  { label: "Top performers", value: "Who are the top 5 students by CGPA and AI prediction confidence?" },
  { label: "Departments breakdown", value: "List all departments with the number of students in each." },
  { label: "All assessments", value: "List all assessment templates created so far with who created them." },
];

const AICopilot = () => {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeGroup, setActiveGroup] = useState(null);

  const isFaculty = user?.role === 'faculty';
  const isAdmin = user?.role === 'admin';
  const isStudent = user?.role === 'student';

  const getGreeting = () => {
    const firstName = user?.name?.split(' ')[0] || 'there';
    if (isFaculty) {
      return `Hello **${firstName}**! I am your **Faculty Intelligence Copilot** powered by Google AI.\n\nI have **live access to your student database**. Ask me about:\n- **At-risk students** likely to fail\n- **Class performance** analytics\n- **Individual student** deep-dives\n- **Teaching strategies** and assessment design`;
    }
    if (isAdmin) {
      return `Hello **${firstName}**! I am your **Admin Intelligence Copilot** with full live database access.\n\nAsk me anything about:\n- 👥 **Faculty** — list all faculty, their departments, emails\n- 🎓 **Students** — performance, predictions, at-risk analysis\n- 🏢 **Departments & Courses** — all academic structure\n- 📋 **Assessments** — created templates and results\n- 📊 **System-wide stats** and analytics`;
    }
    return `Hello **${firstName}**! I am your **PredictEdu Academic Copilot** powered by Google AI.\n\nAsk me about your **scores**, **predictions**, **attendance**, or **career advice**!`;
  };

  const [messages, setMessages] = useState([{ sender: 'bot', text: getGreeting() }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);

  // Scroll to bottom of chat WITHOUT stealing page focus
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, typing]);

  // Refocus input after bot finishes responding
  useEffect(() => {
    if (!typing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [typing]);

  // Autofocus input when panel opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const handleClearHistory = () => {
    setMessages([{ sender: 'bot', text: getGreeting() }]);
    setActiveGroup(null);
  };

  const handleSend = async (text) => {
    if (!text.trim() || typing) return;
    setMessages(prev => [...prev, { sender: 'user', text }]);
    setInput('');
    setTyping(true);
    setActiveGroup(null);

    // Direct student search shortcut for faculty/admin (augments the Gemini query)
    const query = text.toLowerCase();
    const isDirectSearch = !isStudent && (query.startsWith('search ') || query.startsWith('find student'));

    if (isDirectSearch) {
      let searchKey = query.replace(/^(search|find student)\s*/i, '').replace(/[?.!]/g, '').trim() || 'a';
      try {
        const res = await api.get('/students', { params: { search: searchKey, limit: 5 } });
        const students = res.data.data || [];
        let reply = '';
        if (students.length > 0) {
          reply = `Found **${students.length}** student(s) matching **"${searchKey}"**:\n\n` +
            students.map((s, idx) => {
              const dept = typeof s.department === 'object' ? s.department?.name : s.department;
              return `**${idx + 1}. ${s.name}** (\`${s.rollNumber}\`)\n` +
                `• **Dept**: ${dept || 'N/A'}\n` +
                `• **Attendance**: ${s.attendancePercentage}% | **Internal Marks**: ${s.internalMarks}/100 | **CGPA**: ${s.previousCGPA}\n` +
                `• **AI Prediction**: **${s.prediction?.result?.toUpperCase() || 'PENDING'}** (Confidence: ${s.prediction?.confidence || 0}%)`;
            }).join('\n\n');
        } else {
          reply = `No students found matching **"${searchKey}"**. Try a different name or roll number.`;
        }
        setMessages(prev => [...prev, { sender: 'bot', text: reply }]);
        setTyping(false);
        return;
      } catch {
        // fall through to AI
      }
    }

    // Send to backend AI (which has full student DB context for faculty/admin)
    try {
      const chatHistory = messages.map(m => ({ sender: m.sender, text: m.text }));
      const res = await api.post('/ai/chat', { message: text, history: chatHistory });
      if (res.data.success) {
        setMessages(prev => [...prev, { sender: 'bot', text: res.data.text }]);
      } else {
        setMessages(prev => [...prev, { sender: 'bot', text: res.data.error || "Sorry, I couldn't reach the AI service right now." }]);
      }
    } catch (err) {
      console.error('AICopilot error:', err);
      const errorMessage = err.response?.data?.error || "I'm having trouble connecting to the AI service. Please try again in a moment.";
      setMessages(prev => [...prev, { sender: 'bot', text: errorMessage }]);
    } finally {
      setTyping(false);
    }
  };

  const panelWidth = isExpanded ? 'w-[680px]' : 'w-[400px]';
  const panelHeight = isExpanded ? 'h-[700px]' : 'h-[560px]';

  return (
    <div className="fixed bottom-6 right-6 z-50 font-sans">

      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-tr from-brand-600 via-indigo-600 to-violet-500 text-white shadow-2xl shadow-brand-500/40 transition-all duration-300 hover:scale-110 active:scale-95 relative group"
          aria-label="Open AI Copilot"
        >
          <Sparkles size={24} className="group-hover:rotate-12 transition-transform duration-300" />
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 text-[9px] font-extrabold items-center justify-center text-white">AI</span>
          </span>
        </button>
      )}

      {/* Chat Panel */}
      {isOpen && (
        <GlassCard
          className={`flex flex-col justify-between border border-white/40 dark:border-slate-800/80 shadow-2xl p-0 overflow-hidden rounded-3xl backdrop-blur-xl transition-all duration-300 ${panelWidth} ${panelHeight}`}
        >

          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-slate-900 via-brand-950 to-indigo-950 text-white border-b border-white/10 shrink-0">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-gradient-to-tr from-brand-500 to-indigo-500 rounded-xl shadow-inner">
                <Sparkles size={16} className="text-white" />
              </div>
              <div>
                <h4 className="font-bold text-xs tracking-wide text-white">
                  {isFaculty ? 'Faculty Intelligence Copilot' : isAdmin ? 'Admin Intelligence Copilot' : 'PredictEdu Copilot'}
                </h4>
                <div className="flex items-center space-x-1.5 mt-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span className="text-[9px] text-slate-300 font-medium">
                    {isFaculty || isAdmin ? 'Live DB · Gemini AI Active' : 'Multi-Model AI Active'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-1">
              <button onClick={handleClearHistory} title="Clear Chat" className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition">
                <Trash2 size={14} />
              </button>
              <button onClick={() => setIsExpanded(!isExpanded)} title={isExpanded ? 'Collapse' : 'Expand'} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition">
                {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
              <button onClick={() => setIsOpen(false)} title="Close" className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition">
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Faculty Prompt Toolbar — faculty only */}
          {isFaculty && messages.length < 4 && (
            <div className="shrink-0 px-4 pt-3 pb-1 bg-white/80 dark:bg-slate-900/60 border-b border-slate-200/50 dark:border-slate-800/50">
              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400 mb-2 flex items-center space-x-1">
                <Zap size={9} className="text-brand-500" />
                <span>Smart Actions</span>
              </p>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {FACULTY_PROMPT_GROUPS.map((group, i) => {
                  const Icon = group.icon;
                  const isActive = activeGroup === i;
                  return (
                    <button
                      key={i}
                      onClick={() => setActiveGroup(isActive ? null : i)}
                      className={`flex items-center space-x-1.5 text-[10px] font-semibold px-3 py-1.5 rounded-full border transition-all duration-150 ${
                        isActive
                          ? 'bg-brand-500 text-white border-brand-500 shadow-md shadow-brand-500/20'
                          : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand-400 hover:text-brand-600'
                      }`}
                    >
                      <Icon size={10} />
                      <span>{group.label}</span>
                      <ChevronDown size={9} className={`transition-transform ${isActive ? 'rotate-180' : ''}`} />
                    </button>
                  );
                })}
              </div>

              {/* Expanded group sub-prompts */}
              {activeGroup !== null && (
                <div className="flex flex-wrap gap-1.5 pb-2 pt-0.5 border-t border-slate-200/50 dark:border-slate-800/50 mt-1">
                  {FACULTY_PROMPT_GROUPS[activeGroup].prompts.map((p, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(p.value)}
                      className="text-[10px] font-semibold bg-white dark:bg-slate-800 border border-brand-200 dark:border-brand-700 px-3 py-1 rounded-full text-brand-600 dark:text-brand-300 hover:bg-brand-500 hover:text-white hover:border-brand-500 transition-all duration-150 shadow-sm"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Admin quick prompts */}
          {isAdmin && messages.length < 4 && (
            <div className="px-4 py-2.5 flex flex-col space-y-1.5 bg-white/70 dark:bg-slate-900/60 border-b border-slate-200/50 dark:border-slate-800/50 shrink-0">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1">
                <Zap size={9} className="text-brand-500" />
                <span>Admin Quick Queries</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ADMIN_PROMPTS.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(p.value)}
                    className="text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1 rounded-full text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500 hover:text-white hover:border-indigo-500 transition-all duration-150 shadow-sm"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Student/generic quick prompts */}
          {isStudent && messages.length < 3 && (
            <div className="px-4 py-2.5 flex flex-col space-y-1.5 bg-white/70 dark:bg-slate-900/60 border-b border-slate-200/50 dark:border-slate-800/50 shrink-0">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Quick Assistance</span>
              <div className="flex flex-wrap gap-1.5">
                {STUDENT_PROMPTS.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(p.value)}
                    className="text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1 rounded-full text-brand-600 dark:text-brand-300 hover:bg-brand-500 hover:text-white hover:border-brand-500 transition-all duration-150 shadow-sm"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/60 dark:bg-slate-900/40">
            {messages.map((msg, i) => (
              <div key={i} className={`flex items-start space-x-2.5 ${msg.sender === 'user' ? 'flex-row-reverse space-x-reverse' : ''}`}>
                <div className={`p-2 rounded-xl shrink-0 shadow-sm ${
                  msg.sender === 'bot'
                    ? isFaculty ? 'bg-indigo-600 text-white' : 'bg-brand-500 text-white'
                    : 'bg-slate-800 text-slate-200'
                }`}>
                  {msg.sender === 'bot'
                    ? (isFaculty ? <Users size={13} /> : <Bot size={13} />)
                    : <User size={13} />}
                </div>

                <div className={`p-3.5 rounded-2xl text-xs max-w-[83%] shadow-sm ${
                  msg.sender === 'bot'
                    ? 'bg-white dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700/60'
                    : 'bg-gradient-to-r from-brand-600 to-indigo-600 text-white font-medium'
                }`}>
                  {msg.sender === 'bot' ? <FormattedText text={msg.text} /> : msg.text}
                </div>
              </div>
            ))}

            {typing && (
              <div className="flex items-start space-x-2.5">
                <div className={`p-2 rounded-xl shrink-0 shadow-sm ${isFaculty ? 'bg-indigo-600' : 'bg-brand-500'} text-white`}>
                  {isFaculty ? <Users size={13} /> : <Bot size={13} />}
                </div>
                <div className="p-3.5 bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/60 rounded-2xl flex items-center space-x-2">
                  <span className="text-[10px] text-slate-400 font-medium mr-1">
                    {isFaculty ? 'Analyzing student data' : 'Thinking'}
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-500 animate-bounce"></span>
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-bounce [animation-delay:0.2s]"></span>
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-500 animate-bounce [animation-delay:0.4s]"></span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Faculty search hint */}
          {(isFaculty || isAdmin) && (
            <div className="px-4 py-1.5 bg-indigo-50/80 dark:bg-indigo-950/20 border-t border-indigo-100 dark:border-indigo-900/30 shrink-0">
              <p className="text-[9px] text-indigo-500 dark:text-indigo-400 font-medium">
                💡 Tip: Type <span className="font-bold">search [name]</span> for instant student lookup
              </p>
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => { e.preventDefault(); handleSend(input); }}
            className="flex items-center space-x-2 p-3.5 border-t border-slate-200/60 dark:border-slate-800/60 bg-white dark:bg-slate-850 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="glass-input flex-1 px-4 py-2.5 rounded-xl text-xs border border-slate-200 dark:border-slate-700/60 focus:ring-1 focus:ring-brand-500 focus:outline-none"
              placeholder={
                isFaculty
                  ? "Ask about students, performance, at-risk analysis..."
                  : isAdmin
                  ? "Ask about faculty, students, departments, assessments..."
                  : "Ask Copilot anything about scores, prediction, or attendance..."
              }
            />
            <button
              type="submit"
              disabled={!input.trim() || typing}
              className="p-2.5 rounded-xl bg-gradient-to-tr from-brand-600 to-indigo-600 hover:from-brand-700 hover:to-indigo-700 text-white shadow-md shadow-brand-500/20 disabled:opacity-40 transition-all hover:scale-105 active:scale-95"
            >
              <Send size={14} />
            </button>
          </form>

        </GlassCard>
      )}
    </div>
  );
};

export default AICopilot;
