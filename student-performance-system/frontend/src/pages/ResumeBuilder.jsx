import React, { useState, useEffect } from 'react';
import { api, useAuth } from '../context/AuthContext';
import Header from '../components/Header';
import GlassCard from '../components/GlassCard';
import { PageShell } from '../components/AdminUI';
import { FileText, Download, Briefcase, Rocket, RefreshCw, Plus, Trash2, User, Phone, Link as LinkIcon, Book, Code, FileSignature } from 'lucide-react';

const ResumeBuilder = () => {
  const { profile } = useAuth();
  const [studentData, setStudentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  // ─── Form States ────────────────────────────────────────────────────────
  const [personalInfo, setPersonalInfo] = useState({ phone: '', linkedin: '', github: '', portfolio: '' });
  const [summary, setSummary] = useState('Highly motivated computer science student with a strong foundation in web development and data structures. Eager to leverage technical skills in a fast-paced environment to build robust applications.');
  const [education, setEducation] = useState({ university: "Bharati Vidyapeeth's Institute", location: 'Navi Mumbai, India', degree: 'MCA', year: '2026' });
  
  const [customSkills, setCustomSkills] = useState([
    { category: 'Programming', skills: 'JavaScript, Python, Java' },
    { category: 'Development', skills: 'React, Node.js, Express, MongoDB, SQL' }
  ]);
  
  const [customProjects, setCustomProjects] = useState([
    { title: 'AI-Powered Student Dashboard', description: 'Built an intelligent portal providing academic predictions and learning roadmaps using the MERN stack and Python.' }
  ]);
  
  const [customExperience, setCustomExperience] = useState([
    { role: 'Web Development Intern', company: 'TechSolutions Inc', description: 'Developed fully responsive web layouts and created REST API endpoints for user accounts database management.' }
  ]);

  useEffect(() => {
    const fetchStudentProfile = async () => {
      try {
        if (profile?._id) {
          const res = await api.get(`/students/${profile._id}`);
          if (res.data?.success) {
            setStudentData(res.data.data);
          }
        }
      } catch (err) {
        setError('Failed to fetch performance profile data.');
      } finally {
        setLoading(false);
      }
    };
    fetchStudentProfile();
  }, [profile]);

  // Handlers for dynamic lists
  const handleAddSkill = () => setCustomSkills([...customSkills, { category: 'Tools', skills: 'Git, Docker, Postman' }]);
  const handleRemoveSkill = (idx) => setCustomSkills(customSkills.filter((_, i) => i !== idx));
  const handleSkillChange = (idx, field, value) => {
    const updated = [...customSkills];
    updated[idx][field] = value;
    setCustomSkills(updated);
  };

  const handleAddProject = () => setCustomProjects([...customProjects, { title: 'New project title', description: 'Brief details about project and tech stack used.' }]);
  const handleRemoveProject = (idx) => setCustomProjects(customProjects.filter((_, i) => i !== idx));
  const handleProjectChange = (idx, field, value) => {
    const updated = [...customProjects];
    updated[idx][field] = value;
    setCustomProjects(updated);
  };

  const handleAddExperience = () => setCustomExperience([...customExperience, { role: 'Job role / Title', company: 'Company Name', description: 'Details about key achievements and tasks.' }]);
  const handleRemoveExperience = (idx) => setCustomExperience(customExperience.filter((_, i) => i !== idx));
  const handleExperienceChange = (idx, field, value) => {
    const updated = [...customExperience];
    updated[idx][field] = value;
    setCustomExperience(updated);
  };

  const handleGeneratePDF = async () => {
    if (!studentData) return;
    setDownloading(true);
    try {
      const response = await api.post('/resume/generate', {
        personalInfo,
        summary,
        education,
        customSkills,
        customProjects,
        customExperience
      }, {
        responseType: 'blob'
      });

      const blob = new Blob([response.data], { type: 'application/pdf' });
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = `Resume_${studentData.name.replace(/\s+/g, '_')}.pdf`;
      link.click();
    } catch (err) {
      alert('Error downloading resume PDF: ' + err.message);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-900 transition-colors">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500 border-t-transparent"></div>
      </div>
    );
  }

  if (error || !studentData) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 px-4">
        <FileText size={48} className="text-rose-500 mb-4 animate-bounce" />
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">Profile Loading Error</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 text-center max-w-md">
          {error || 'No academic profile matches your login. Contact administration.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50 text-slate-900">
      <Header title="ATS Resume Builder" />
      <PageShell maxWidth="max-w-4xl">
          
          <div className="sticky top-0 z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-white/80 dark:bg-slate-850/80 backdrop-blur-md p-6 rounded-3xl border border-slate-200 dark:border-slate-800/50 shadow-sm mb-8">
            <div>
              <h3 className="font-bold text-slate-800 dark:text-white text-base">ATS-Compliant Template</h3>
              <p className="text-xs text-slate-500 mt-1">This builder auto-compiles your details, CGPA, and completed roadmap achievements into a single-column layout.</p>
            </div>
            <button
              onClick={handleGeneratePDF}
              disabled={downloading}
              className="flex items-center space-x-2 px-6 py-3.5 rounded-2xl bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs shadow-lg shadow-brand-500/15 disabled:opacity-50 transition-all shrink-0 hover:scale-[1.02] active:scale-[0.98]"
            >
              {downloading ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
              <span>{downloading ? 'Compiling PDF...' : 'Download Resume PDF'}</span>
            </button>
          </div>

          <div className="space-y-8 pb-12">
            
            {/* Personal Info */}
            <GlassCard className="p-6 border border-white/10 space-y-4">
              <h4 className="font-bold text-sm uppercase text-brand-500 tracking-wider flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800/50 pb-3">
                <User size={16} />
                <span>Personal & Contact Info</span>
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Phone Number</label>
                  <div className="relative">
                    <Phone size={14} className="absolute left-3 top-3 text-slate-400" />
                    <input type="text" value={personalInfo.phone} onChange={(e) => setPersonalInfo({...personalInfo, phone: e.target.value})} placeholder="+1 234 567 890" className="glass-input w-full pl-9 pr-4 py-2.5 rounded-xl text-xs" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">LinkedIn Profile</label>
                  <div className="relative">
                    <LinkIcon size={14} className="absolute left-3 top-3 text-slate-400" />
                    <input type="text" value={personalInfo.linkedin} onChange={(e) => setPersonalInfo({...personalInfo, linkedin: e.target.value})} placeholder="linkedin.com/in/username" className="glass-input w-full pl-9 pr-4 py-2.5 rounded-xl text-xs" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">GitHub Profile</label>
                  <div className="relative">
                    <LinkIcon size={14} className="absolute left-3 top-3 text-slate-400" />
                    <input type="text" value={personalInfo.github} onChange={(e) => setPersonalInfo({...personalInfo, github: e.target.value})} placeholder="github.com/username" className="glass-input w-full pl-9 pr-4 py-2.5 rounded-xl text-xs" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Portfolio Website</label>
                  <div className="relative">
                    <LinkIcon size={14} className="absolute left-3 top-3 text-slate-400" />
                    <input type="text" value={personalInfo.portfolio} onChange={(e) => setPersonalInfo({...personalInfo, portfolio: e.target.value})} placeholder="yourportfolio.com" className="glass-input w-full pl-9 pr-4 py-2.5 rounded-xl text-xs" />
                  </div>
                </div>
              </div>
            </GlassCard>

            {/* Professional Summary */}
            <GlassCard className="p-6 border border-white/10 space-y-4">
              <h4 className="font-bold text-sm uppercase text-indigo-500 tracking-wider flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800/50 pb-3">
                <FileSignature size={16} />
                <span>Professional Summary</span>
              </h4>
              <div className="pt-2">
                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="A brief overview of your skills, experience, and career goals..."
                  className="glass-input w-full h-24 p-4 rounded-xl text-xs leading-relaxed resize-none"
                />
              </div>
            </GlassCard>

            {/* Education */}
            <GlassCard className="p-6 border border-white/10 space-y-4">
              <h4 className="font-bold text-sm uppercase text-emerald-500 tracking-wider flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800/50 pb-3">
                <Book size={16} />
                <span>Education</span>
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">University / College</label>
                  <input type="text" value={education.university} onChange={(e) => setEducation({...education, university: e.target.value})} className="glass-input w-full px-4 py-2.5 rounded-xl text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Location</label>
                  <input type="text" value={education.location} onChange={(e) => setEducation({...education, location: e.target.value})} className="glass-input w-full px-4 py-2.5 rounded-xl text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Degree / Course</label>
                  <input type="text" value={education.degree} onChange={(e) => setEducation({...education, degree: e.target.value})} className="glass-input w-full px-4 py-2.5 rounded-xl text-xs" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Graduation Year</label>
                  <input type="text" value={education.year} onChange={(e) => setEducation({...education, year: e.target.value})} className="glass-input w-full px-4 py-2.5 rounded-xl text-xs" />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 mt-2 italic">* Your CGPA, Department, and Semester are automatically appended to this section.</p>
            </GlassCard>

            {/* Skills */}
            <GlassCard className="p-6 border border-white/10 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/50 pb-3">
                <h4 className="font-bold text-sm uppercase text-sky-500 tracking-wider flex items-center space-x-2">
                  <Code size={16} />
                  <span>Technical Skills</span>
                </h4>
                <button onClick={handleAddSkill} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-sky-500 hover:bg-sky-500/5 transition-all text-xs font-bold flex items-center space-x-1">
                  <Plus size={12} />
                  <span>Add Skill Category</span>
                </button>
              </div>
              <div className="space-y-4 pt-2">
                {customSkills.map((skill, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row gap-3 relative bg-slate-50/50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800/50">
                    <button onClick={() => handleRemoveSkill(idx)} className="absolute right-3 top-3 text-slate-400 hover:text-rose-500 transition-colors">
                      <Trash2 size={14} />
                    </button>
                    <div className="w-full sm:w-1/3">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Category (e.g. Languages)</label>
                      <input type="text" value={skill.category} onChange={(e) => handleSkillChange(idx, 'category', e.target.value)} className="glass-input w-full px-3.5 py-2.5 rounded-xl text-xs" />
                    </div>
                    <div className="w-full sm:w-2/3 pr-6">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Skills (comma separated)</label>
                      <input type="text" value={skill.skills} onChange={(e) => handleSkillChange(idx, 'skills', e.target.value)} className="glass-input w-full px-3.5 py-2.5 rounded-xl text-xs" />
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            {/* Custom Experience Section */}
            <GlassCard className="p-6 border border-white/10 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/50 pb-3">
                <h4 className="font-bold text-sm uppercase text-violet-500 tracking-wider flex items-center space-x-2">
                  <Briefcase size={16} />
                  <span>Experience</span>
                </h4>
                <button onClick={handleAddExperience} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-violet-500 hover:bg-violet-500/5 transition-all text-xs font-bold flex items-center space-x-1">
                  <Plus size={12} />
                  <span>Add Work</span>
                </button>
              </div>

              <div className="space-y-4 pt-2">
                {customExperience.map((exp, idx) => (
                  <div key={idx} className="relative bg-slate-50/50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800/50 space-y-3">
                    <button onClick={() => handleRemoveExperience(idx)} className="absolute right-4 top-4 text-slate-400 hover:text-rose-500 transition-colors">
                      <Trash2 size={14} />
                    </button>
                    <div className="grid grid-cols-2 gap-4 pr-6">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Role / Title</label>
                        <input type="text" value={exp.role} onChange={(e) => handleExperienceChange(idx, 'role', e.target.value)} className="glass-input w-full px-3.5 py-2.5 rounded-xl text-xs" />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Company</label>
                        <input type="text" value={exp.company} onChange={(e) => handleExperienceChange(idx, 'company', e.target.value)} className="glass-input w-full px-3.5 py-2.5 rounded-xl text-xs" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Details & Tasks</label>
                      <textarea value={exp.description} onChange={(e) => handleExperienceChange(idx, 'description', e.target.value)} className="glass-input w-full h-20 p-3 rounded-xl text-xs leading-relaxed resize-none" />
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

            {/* Custom Projects Section */}
            <GlassCard className="p-6 border border-white/10 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/50 pb-3">
                <h4 className="font-bold text-sm uppercase text-rose-500 tracking-wider flex items-center space-x-2">
                  <Rocket size={16} />
                  <span>Projects</span>
                </h4>
                <button onClick={handleAddProject} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-rose-500 hover:bg-rose-500/5 transition-all text-xs font-bold flex items-center space-x-1">
                  <Plus size={12} />
                  <span>Add Project</span>
                </button>
              </div>

              <div className="space-y-4 pt-2">
                {customProjects.map((proj, idx) => (
                  <div key={idx} className="relative bg-slate-50/50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800/50 space-y-3">
                    <button onClick={() => handleRemoveProject(idx)} className="absolute right-4 top-4 text-slate-400 hover:text-rose-500 transition-colors">
                      <Trash2 size={14} />
                    </button>
                    <div className="pr-6">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Project Title</label>
                      <input type="text" value={proj.title} onChange={(e) => handleProjectChange(idx, 'title', e.target.value)} className="glass-input w-full px-3.5 py-2.5 rounded-xl text-xs" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Description</label>
                      <textarea value={proj.description} onChange={(e) => handleProjectChange(idx, 'description', e.target.value)} className="glass-input w-full h-20 p-3 rounded-xl text-xs leading-relaxed resize-none" />
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>

          </div>
        </PageShell>
    </div>
  );
};

export default ResumeBuilder;
