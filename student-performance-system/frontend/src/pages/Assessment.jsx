import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, api } from '../context/AuthContext';
import Header from '../components/Header';
import GlassCard from '../components/GlassCard';
import { PageShell } from '../components/AdminUI';
import {
  BookOpen, AlertTriangle, CheckCircle, ArrowRight, Award,
  RefreshCw, Clock, Lock, Send
} from 'lucide-react';

const Assessment = () => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);

  const [templates, setTemplates] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [fetchingData, setFetchingData] = useState(true);

  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [currentQuiz, setCurrentQuiz] = useState([]);
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [quizResult, setQuizResult] = useState(null);
  const [error, setError] = useState('');
  const [enrollingId, setEnrollingId] = useState(null);

  useEffect(() => {
    const fetchProfile = async () => {
      if (profile?._id) {
        try {
          const res = await api.get(`/students/${profile._id}`);
          setStudent(res.data.data);
        } catch (err) {
          console.error(err);
        }
      }
      setLoading(false);
    };
    fetchProfile();
  }, [profile]);

  useEffect(() => {
    if (!loading && !student) navigate('/student/setup');
  }, [loading, student, navigate]);

  const fetchData = async () => {
    setFetchingData(true);
    try {
      const [tplRes, enRes] = await Promise.all([
        api.get('/assessment-templates'),
        api.get('/enrollments/my'),
      ]);
      if (tplRes.data.success) setTemplates(tplRes.data.data);
      if (enRes.data.success) setEnrollments(enRes.data.data);
    } catch (err) {
      setError('Failed to load assessments. Please try again.');
    } finally {
      setFetchingData(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  if (loading || !student) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  // Map enrollment by template ID
  const enrollmentMap = enrollments.reduce((acc, en) => {
    const tId = en.assessmentTemplate?._id || en.assessmentTemplate;
    acc[tId] = en;
    return acc;
  }, {});

  const handleEnroll = async (templateId) => {
    setEnrollingId(templateId);
    setError('');
    try {
      await api.post('/enrollments/request', { assessmentTemplateId: templateId });
      await fetchData();
    } catch (err) {
      setError(err.response?.data?.error || 'Enrollment request failed.');
    } finally {
      setEnrollingId(null);
    }
  };

  const startQuiz = (template) => {
    setSelectedTemplate(template);
    setCurrentQuiz(template.questions);
    setQuizIndex(0);
    setSelectedAnswers({});
    setQuizResult(null);
    setError('');
  };

  const handleSelectOption = (option) => {
    setSelectedAnswers(prev => ({ ...prev, [quizIndex]: option }));
  };

  const handleNext = () => { if (quizIndex < currentQuiz.length - 1) setQuizIndex(q => q + 1); };
  const handlePrevious = () => { if (quizIndex > 0) setQuizIndex(q => q - 1); };

  const handleSubmit = async () => {
    if (Object.keys(selectedAnswers).length < currentQuiz.length) {
      return setError('Please answer all questions before submitting.');
    }
    setSubmitting(true);
    setError('');
    const formattedAnswers = currentQuiz.map((q, idx) => ({
      question: q.question,
      selectedOption: selectedAnswers[idx],
      correctOption: q.correctOption
    }));
    try {
      const res = await api.post('/assessments/submit', {
        category: selectedTemplate.title,
        answers: formattedAnswers
      });
      if (res.data?.success) {
        setQuizResult(res.data.data);
        await fetchData(); // refresh enrollment status
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Submit assessment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render quiz ──────────────────────────────────────────────────────────────
  if (selectedTemplate && !quizResult) {
    return (
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50 text-slate-900">
        <Header title="Skill Assessments" />
        <PageShell maxWidth="max-w-2xl">
          <GlassCard className="p-8 border">
            <div className="flex items-center justify-between mb-8 border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-bold text-slate-800 text-lg">{selectedTemplate.title}</h3>
                <span className="text-xs text-slate-400">Question {quizIndex + 1} of {currentQuiz.length}</span>
              </div>
              <button onClick={() => setSelectedTemplate(null)} className="text-xs text-slate-400 hover:text-rose-500 font-semibold transition-colors">
                Exit Quiz
              </button>
            </div>

            {error && (
              <div className="flex items-center space-x-2 rounded-2xl bg-rose-500/10 p-4 text-xs text-rose-500 border border-rose-500/20 mb-6">
                <AlertTriangle size={16} className="shrink-0" /><span>{error}</span>
              </div>
            )}

            {/* Progress */}
            <div className="h-1.5 w-full bg-slate-200 rounded-full mb-8 overflow-hidden">
              <div className="h-full bg-brand-500 transition-all duration-300" style={{ width: `${((quizIndex + 1) / currentQuiz.length) * 100}%` }} />
            </div>

            <h4 className="text-base font-bold text-slate-800 leading-relaxed mb-8">{currentQuiz[quizIndex]?.question}</h4>

            <div className="space-y-3.5 mb-8">
              {currentQuiz[quizIndex]?.options.map(opt => (
                <button
                  key={opt}
                  onClick={() => handleSelectOption(opt)}
                  className={`w-full text-left px-5 py-4 rounded-2xl border text-sm font-semibold transition-all duration-200 ${
                    selectedAnswers[quizIndex] === opt
                      ? 'bg-brand-500/10 border-brand-500/50 text-brand-600'
                      : 'bg-white/30 border-slate-200/40 hover:border-slate-300'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>

            <div className="flex justify-between items-center border-t border-slate-100 pt-6">
              <button onClick={handlePrevious} disabled={quizIndex === 0} className="px-5 py-2.5 rounded-xl border text-xs font-bold disabled:opacity-30 transition-all">Previous</button>
              {quizIndex === currentQuiz.length - 1 ? (
                <button onClick={handleSubmit} disabled={submitting} className="px-6 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold shadow-lg shadow-brand-500/15 flex items-center space-x-1.5 disabled:opacity-50">
                  {submitting && <RefreshCw size={12} className="animate-spin" />}
                  <span>{submitting ? 'Submitting...' : 'Submit Answers'}</span>
                </button>
              ) : (
                <button onClick={handleNext} disabled={!selectedAnswers[quizIndex]} className="px-6 py-2.5 rounded-xl bg-slate-800 text-white text-xs font-bold disabled:opacity-30 transition-all">Next</button>
              )}
            </div>
          </GlassCard>
        </PageShell>
      </div>
    );
  }

  // ── Render result ────────────────────────────────────────────────────────────
  if (quizResult) {
    return (
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50 text-slate-900">
        <Header title="Skill Assessments" />
        <PageShell maxWidth="max-w-xl">
          <GlassCard className="p-8 text-center border border-emerald-500/20">
            <div className="p-4 bg-emerald-500/10 text-emerald-500 rounded-full w-fit mx-auto mb-6"><Award size={48} /></div>
            <h2 className="text-2xl font-extrabold text-slate-800">Assessment Complete!</h2>
            <p className="text-sm text-slate-400 mt-1">{selectedTemplate?.title}</p>

            <div className="my-8">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Your Score</span>
              <h3 className="text-6xl font-black text-emerald-500 mt-2">{quizResult.score}%</h3>
              <p className="text-xs text-slate-400 mt-2 font-medium">Result: {quizResult.score >= 70 ? '✅ Proficient' : '⚠️ Needs Review'}</p>
            </div>

            <div className="space-y-3 mb-8 text-left max-h-56 overflow-y-auto pr-2">
              {quizResult.answers.map((ans, idx) => (
                <div key={idx} className={`p-3 rounded-xl border text-xs ${ans.isCorrect ? 'bg-emerald-500/5 border-emerald-500/10 text-emerald-600' : 'bg-rose-500/5 border-rose-500/10 text-rose-600'}`}>
                  <p className="font-bold">Q{idx + 1}: {ans.question}</p>
                  <p className="mt-1 font-semibold">Your answer: {ans.selectedOption} {ans.isCorrect ? '✓' : '✗'}</p>
                  {!ans.isCorrect && <p className="text-slate-500 mt-0.5">Correct: {ans.correctOption}</p>}
                </div>
              ))}
            </div>

            <button onClick={() => { setSelectedTemplate(null); setQuizResult(null); }} className="w-full py-3.5 rounded-2xl border border-slate-200 hover:bg-slate-100 text-xs font-bold transition-all">
              Back to Assessments
            </button>
          </GlassCard>
        </PageShell>
      </div>
    );
  }

  // ── Render main list ─────────────────────────────────────────────────────────
  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50 text-slate-900">
      <Header title="Skill Assessments" />
      <PageShell maxWidth="max-w-7xl">
        <div className="space-y-6">

          {error && (
            <div className="flex items-center space-x-2 rounded-2xl bg-rose-500/10 p-4 text-xs text-rose-500 border border-rose-500/20">
              <AlertTriangle size={16} className="shrink-0" /><span>{error}</span>
            </div>
          )}

          <div className="text-center py-4">
            <h2 className="text-2xl font-bold text-slate-800">Available Assessments</h2>
            <p className="text-sm text-slate-400 mt-1.5">Request access to an assessment — your faculty will approve it before you can begin.</p>
          </div>

          {fetchingData ? (
            <div className="flex justify-center py-16">
              <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
            </div>
          ) : templates.length === 0 ? (
            <GlassCard className="py-20 text-center">
              <BookOpen size={48} className="text-slate-300 mx-auto mb-4" />
              <p className="text-slate-400 font-medium">No assessments available yet.</p>
              <p className="text-xs text-slate-300 mt-1">Your faculty hasn't created any assessments yet.</p>
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {templates.map(template => {
                const enrollment = enrollmentMap[template._id];
                const status = enrollment?.status;

                return (
                  <GlassCard key={template._id} className="flex flex-col justify-between p-6 border hover:border-brand-500/20 transition-all duration-300">
                    <div>
                      <div className="flex items-start justify-between mb-4">
                        <div className="p-3 bg-brand-500/10 text-brand-500 rounded-2xl">
                          <BookOpen size={22} />
                        </div>
                        {status && (
                          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                            status === 'Approved' ? 'bg-brand-50 text-brand-700 border-brand-200' :
                            status === 'Requested' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                            status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                            'bg-rose-50 text-rose-700 border-rose-200'
                          }`}>
                            {status}
                          </span>
                        )}
                      </div>

                      <h3 className="font-bold text-slate-800 text-base leading-snug">{template.title}</h3>
                      <p className="text-xs text-slate-400 mt-2">{template.questions.length} Questions • ~{template.questions.length * 2} min</p>

                      {/* Completed score display */}
                      {status === 'Completed' && enrollment.score != null && (
                        <div className="mt-4 flex items-center space-x-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
                          <Award size={16} className="text-emerald-500" />
                          <span className="text-sm font-black text-emerald-600">{enrollment.score}%</span>
                          <span className="text-xs text-emerald-500">{enrollment.score >= 70 ? 'Proficient' : 'Needs Review'}</span>
                        </div>
                      )}
                    </div>

                    <div className="mt-6">
                      {/* No enrollment */}
                      {!enrollment && (
                        <button
                          onClick={() => handleEnroll(template._id)}
                          disabled={enrollingId === template._id}
                          className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold text-xs transition-all shadow-md disabled:opacity-60"
                        >
                          <span>{enrollingId === template._id ? 'Requesting...' : 'Request Enrollment'}</span>
                          <Send size={13} />
                        </button>
                      )}

                      {/* Requested */}
                      {status === 'Requested' && (
                        <div className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 font-semibold text-xs">
                          <Clock size={13} />
                          <span>Awaiting Faculty Approval</span>
                        </div>
                      )}

                      {/* Approved — can take test */}
                      {status === 'Approved' && (
                        <button
                          onClick={() => startQuiz(template)}
                          className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-xs transition-all shadow-md shadow-brand-500/20"
                        >
                          <span>Launch Assessment</span>
                          <ArrowRight size={13} />
                        </button>
                      )}

                      {/* Rejected */}
                      {status === 'Rejected' && (
                        <div className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 font-semibold text-xs">
                          <Lock size={13} />
                          <span>Enrollment Rejected — Contact Faculty</span>
                        </div>
                      )}

                      {/* Completed */}
                      {status === 'Completed' && (
                        <div className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-xs">
                          <CheckCircle size={13} />
                          <span>Assessment Completed</span>
                        </div>
                      )}
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          )}
        </div>
      </PageShell>
    </div>
  );
};

export default Assessment;
