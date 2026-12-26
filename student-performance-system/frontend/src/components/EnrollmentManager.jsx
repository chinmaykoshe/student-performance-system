import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../context/AuthContext';
import { Users, CheckCircle, XCircle, UserPlus, Trash2, RefreshCw, ChevronDown, Award, AlertTriangle } from 'lucide-react';
import GlassCard from './GlassCard';

const STATUS_COLORS = {
  Requested: 'bg-amber-100 text-amber-700 border-amber-200',
  Approved: 'bg-brand-100 text-brand-700 border-brand-200',
  Completed: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-100 text-rose-700 border-rose-200',
};

const EnrollmentManager = () => {
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [assignForm, setAssignForm] = useState({ studentId: '', templateId: '' });
  const [assigning, setAssigning] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [filter, setFilter] = useState('All');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const flash = (msg) => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 3000); };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError('');

    // Fetch each independently so a single failure doesn't wipe the whole UI
    const results = await Promise.allSettled([
      api.get('/enrollments/all'),
      api.get('/students?limit=200'),
      api.get('/assessment-templates'),
    ]);

    const [enResult, stuResult, tplResult] = results;

    if (enResult.status === 'fulfilled' && enResult.value.data.success) {
      setEnrollments(enResult.value.data.data);
    } else {
      const msg = enResult.reason?.response?.data?.error || enResult.reason?.message || 'Could not load enrollments';
      // Only set error if it's a real failure, not just empty
      if (enResult.status === 'rejected') setError(`Enrollments: ${msg}`);
    }

    if (stuResult.status === 'fulfilled' && stuResult.value.data.success) {
      setStudents(stuResult.value.data.data);
    }

    if (tplResult.status === 'fulfilled' && tplResult.value.data.success) {
      setTemplates(tplResult.value.data.data);
    }

    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleStatusUpdate = async (enrollmentId, status) => {
    setActionLoading(enrollmentId + status);
    try {
      await api.put(`/enrollments/${enrollmentId}/status`, { status });
      flash(`Enrollment ${status.toLowerCase()} successfully!`);
      fetchAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Action failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemove = async (enrollmentId) => {
    setActionLoading(enrollmentId + 'remove');
    try {
      await api.delete(`/enrollments/${enrollmentId}`);
      flash('Enrollment removed.');
      fetchAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Remove failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDirectAssign = async (e) => {
    e.preventDefault();
    if (!assignForm.studentId || !assignForm.templateId) return;
    setAssigning(true);
    setError('');
    try {
      await api.post('/enrollments/assign', {
        studentId: assignForm.studentId,
        assessmentTemplateId: assignForm.templateId,
      });
      flash('Assessment directly assigned to student!');
      setAssignForm({ studentId: '', templateId: '' });
      fetchAll();
    } catch (err) {
      setError(err.response?.data?.error || 'Assignment failed.');
    } finally {
      setAssigning(false);
    }
  };

  const filtered = filter === 'All' ? enrollments : enrollments.filter(e => e.status === filter);

  const counts = {
    All: enrollments.length,
    Requested: enrollments.filter(e => e.status === 'Requested').length,
    Approved: enrollments.filter(e => e.status === 'Approved').length,
    Completed: enrollments.filter(e => e.status === 'Completed').length,
    Rejected: enrollments.filter(e => e.status === 'Rejected').length,
  };

  return (
    <div className="space-y-6">

      {/* Header row */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Enrollment Management</h2>
          <p className="text-xs text-slate-400 mt-1">Approve student requests or directly assign assessments.</p>
        </div>
        <button onClick={fetchAll} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-500 transition">
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 overflow-hidden">
          <div className="flex items-start space-x-3 px-4 py-4">
            <div className="p-2 bg-rose-100 rounded-xl mt-0.5 shrink-0">
              <AlertTriangle size={16} className="text-rose-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-rose-700">Could not connect to enrollment service</p>
              <p className="text-xs text-rose-500 mt-1">{error}</p>
              <p className="text-xs text-rose-400 mt-2 leading-relaxed">
                💡 The enrollment routes were just added. <strong>Please restart your backend server</strong> and try again.
              </p>
            </div>
            <button
              onClick={fetchAll}
              disabled={loading}
              className="flex items-center space-x-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-60 shrink-0"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}
      {successMsg && (
        <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center space-x-2">
          <CheckCircle size={13} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Direct Assign Panel */}
      <GlassCard className="p-5 border border-dashed border-brand-300 bg-brand-50/30">
        <p className="text-xs font-bold text-brand-700 uppercase tracking-wider mb-3 flex items-center space-x-1.5">
          <UserPlus size={13} />
          <span>Direct Assignment (Bypass Request)</span>
        </p>
        <form onSubmit={handleDirectAssign} className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-48">
            <label className="text-xs font-semibold text-slate-500 block mb-1">Student</label>
            <div className="relative">
              <select
                value={assignForm.studentId}
                onChange={e => setAssignForm(p => ({ ...p, studentId: e.target.value }))}
                className="w-full appearance-none glass-input px-3 py-2.5 text-xs border border-slate-200 rounded-xl pr-8 bg-white"
                required
              >
                <option value="">Select a student...</option>
                {students.map(s => (
                  <option key={s._id} value={s._id}>{s.name} ({s.rollNumber})</option>
                ))}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>
          <div className="flex-1 min-w-48">
            <label className="text-xs font-semibold text-slate-500 block mb-1">Assessment Template</label>
            <div className="relative">
              <select
                value={assignForm.templateId}
                onChange={e => setAssignForm(p => ({ ...p, templateId: e.target.value }))}
                className="w-full appearance-none glass-input px-3 py-2.5 text-xs border border-slate-200 rounded-xl pr-8 bg-white"
                required
              >
                <option value="">Select a template...</option>
                {templates.map(t => (
                  <option key={t._id} value={t._id}>{t.title} ({t.questions.length}Q)</option>
                ))}
              </select>
              <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
          </div>
          <button
            type="submit"
            disabled={assigning}
            className="px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold rounded-xl shadow-md shadow-brand-500/20 transition-all disabled:opacity-50 flex items-center space-x-1.5"
          >
            <UserPlus size={13} />
            <span>{assigning ? 'Assigning...' : 'Assign'}</span>
          </button>
        </form>
      </GlassCard>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {['All', 'Requested', 'Approved', 'Completed', 'Rejected'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
              filter === f
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'
            }`}
          >
            {f} <span className="ml-1 opacity-70">({counts[f]})</span>
          </button>
        ))}
      </div>

      {/* Enrollments Table */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
        </div>
      ) : filtered.length === 0 ? (
        <GlassCard className="py-16 text-center">
          <Users size={40} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-400 font-medium text-sm">No enrollments found</p>
          <p className="text-xs text-slate-300 mt-1">Students can request access from their assessment page</p>
        </GlassCard>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 shadow-sm bg-white">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 text-xs font-bold uppercase tracking-wider bg-slate-50">
                <th className="px-5 py-4">Student</th>
                <th className="px-5 py-4">Assessment</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Score</th>
                <th className="px-5 py-4">Requested</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filtered.map(en => (
                <tr key={en._id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-5 py-4">
                    <p className="font-bold text-slate-800">{en.student?.name || 'Unknown'}</p>
                    <p className="text-xs text-slate-400">{en.student?.email || ''}</p>
                  </td>
                  <td className="px-5 py-4 font-semibold text-slate-700 max-w-[180px] truncate">
                    {en.assessmentTemplate?.title || 'N/A'}
                    <span className="block text-xs text-slate-400 font-normal">{en.assessmentTemplate?.questions?.length || 0} questions</span>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${STATUS_COLORS[en.status] || 'bg-slate-100 text-slate-600'}`}>
                      {en.status}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    {en.status === 'Completed' && en.score != null ? (
                      <span className={`flex items-center space-x-1 font-black text-sm ${en.score >= 70 ? 'text-emerald-600' : 'text-rose-500'}`}>
                        <Award size={14} />
                        <span>{en.score}%</span>
                      </span>
                    ) : (
                      <span className="text-slate-300 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-400">
                    {new Date(en.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      {en.status === 'Requested' && (
                        <>
                          <button
                            onClick={() => handleStatusUpdate(en._id, 'Approved')}
                            disabled={!!actionLoading}
                            className="flex items-center space-x-1 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg transition-all disabled:opacity-50"
                          >
                            <CheckCircle size={11} />
                            <span>{actionLoading === en._id + 'Approved' ? '...' : 'Approve'}</span>
                          </button>
                          <button
                            onClick={() => handleStatusUpdate(en._id, 'Rejected')}
                            disabled={!!actionLoading}
                            className="flex items-center space-x-1 px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold rounded-lg transition-all disabled:opacity-50"
                          >
                            <XCircle size={11} />
                            <span>{actionLoading === en._id + 'Rejected' ? '...' : 'Reject'}</span>
                          </button>
                        </>
                      )}
                      {en.status === 'Approved' && (
                        <button
                          onClick={() => handleStatusUpdate(en._id, 'Rejected')}
                          disabled={!!actionLoading}
                          className="flex items-center space-x-1 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-lg transition-all disabled:opacity-50"
                        >
                          <XCircle size={11} />
                          <span>Revoke</span>
                        </button>
                      )}
                      <button
                        onClick={() => handleRemove(en._id)}
                        disabled={!!actionLoading}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all disabled:opacity-50"
                        title="Remove enrollment"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default EnrollmentManager;
