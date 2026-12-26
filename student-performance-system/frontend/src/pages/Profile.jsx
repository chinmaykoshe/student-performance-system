import React, { useState, useEffect } from 'react';
import { useAuth, api } from '../context/AuthContext';
import Header from '../components/Header';
import { PageShell, PrimaryButton } from '../components/AdminUI';
import { User, Mail, Shield, Save, Lock, AlertCircle, CheckCircle2, Eye, EyeOff, BookOpen, Activity, Zap, RefreshCw } from 'lucide-react';

const Profile = () => {
  const { user, profile } = useAuth();
  
  // Profile Form State
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    role: user?.role || ''
  });

  // Password Reset State
  const [passForm, setPassForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [passStatus, setPassStatus] = useState({ type: '', message: '' });
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);
  const [showPass, setShowPass] = useState({ current: false, new: false, confirm: false });
  const togglePass = (field) => setShowPass(prev => ({ ...prev, [field]: !prev[field] }));

  // Academic Metrics are read-only for students — set by faculty/admin

  // Token Usage State
  const [tokenUsage, setTokenUsage] = useState(null);
  const [loadingTokens, setLoadingTokens] = useState(true);

  useEffect(() => {
    const fetchUsage = async () => {
      try {
        const res = await api.get('/ai/usage');
        if (res.data.success) setTokenUsage(res.data.usage);
      } catch (err) {
        console.error('Failed to fetch token usage', err);
      } finally {
        setLoadingTokens(false);
      }
    };
    fetchUsage();
  }, []);

  const refreshTokens = async () => {
    setLoadingTokens(true);
    try {
      const res = await api.get('/ai/usage');
      if (res.data.success) setTokenUsage(res.data.usage);
    } catch {}
    finally { setLoadingTokens(false); }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.split(' ');
    return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : name.slice(0, 2).toUpperCase();
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePassChange = (e) => {
    const { name, value } = e.target;
    setPassForm(prev => ({ ...prev, [name]: value }));
    setPassStatus({ type: '', message: '' }); // Clear message on type
  };

  const [profileStatus, setProfileStatus] = useState({ type: '', message: '' });
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsUpdatingProfile(true);
    setProfileStatus({ type: '', message: '' });
    try {
      const res = await api.put('/auth/update-profile', { name: formData.name });
      if (res.data?.success) {
        setProfileStatus({ type: 'success', message: 'Profile name updated successfully!' });
      }
    } catch (err) {
      setProfileStatus({ type: 'error', message: err.response?.data?.error || 'Failed to update profile.' });
    } finally {
      setIsUpdatingProfile(false);
    }
  };



  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    
    if (passForm.newPassword !== passForm.confirmPassword) {
      setPassStatus({ type: 'error', message: 'New passwords do not match.' });
      return;
    }
    
    if (passForm.newPassword.length < 5) {
      setPassStatus({ type: 'error', message: 'Password must be at least 5 characters.' });
      return;
    }

    try {
      setIsUpdatingPass(true);
      const res = await api.put('/auth/update-password', {
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword
      });
      
      if (res.data.success) {
        setPassStatus({ type: 'success', message: 'Password updated successfully!' });
        setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      setPassStatus({ 
        type: 'error', 
        message: err.response?.data?.error || 'Failed to update password. Please check your current password.' 
      });
    } finally {
      setIsUpdatingPass(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50 text-slate-900">
      <Header title="My Profile" />
      <PageShell>
        <div className="max-w-3xl mx-auto w-full space-y-6">
          
          {/* Profile Card */}
          <div className="glass-card p-8 rounded-3xl border border-slate-200 shadow-sm bg-white">
            <div className="flex items-center space-x-6">
              <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-tr from-brand-600 to-brand-400 text-white shadow-lg shadow-brand-500/35 text-3xl font-bold">
                {getInitials(user?.name)}
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">{user?.name}</h2>
                <p className="text-slate-500 capitalize flex items-center gap-2 mt-1">
                  <Shield size={16} /> {user?.role} Account
                </p>
                {profile?.department && (
                  <p className="text-slate-500 flex items-center gap-2 mt-1">
                    <User size={16} /> {profile.department}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Edit Profile Form */}
          <div className="glass-card p-8 rounded-3xl border border-slate-200 shadow-sm bg-white">
            <h3 className="text-lg font-bold text-slate-800 mb-6 border-b border-slate-100 pb-4">Personal Information</h3>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <label className="space-y-2 text-sm font-semibold text-slate-600">
                  <span>Full Name</span>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400 pointer-events-none">
                      <User size={18} />
                    </div>
                    <input 
                      type="text" 
                      name="name" 
                      value={formData.name} 
                      onChange={handleChange} 
                      className="glass-input w-full py-3 bg-slate-50 border-slate-200" 
                      style={{ paddingLeft: '2.75rem' }}
                      required 
                    />
                  </div>
                </label>

                <label className="space-y-2 text-sm font-semibold text-slate-600">
                  <span>Email Address</span>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400 pointer-events-none">
                      <Mail size={18} />
                    </div>
                    <input 
                      type="email" 
                      name="email" 
                      value={formData.email} 
                      onChange={handleChange} 
                      className="glass-input w-full py-3 bg-slate-50 border-slate-200" 
                      style={{ paddingLeft: '2.75rem' }}
                      required 
                      disabled // Email changes usually require verification
                    />
                  </div>
                </label>
              </div>

              {profileStatus.message && (
                <div className={`mb-4 flex items-center space-x-3 p-4 rounded-xl text-sm border ${
                  profileStatus.type === 'error'
                    ? 'bg-rose-50 text-rose-600 border-rose-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}>
                  {profileStatus.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
                  <span>{profileStatus.message}</span>
                </div>
              )}

              <div className="flex justify-end pt-4">
                <PrimaryButton type="submit" disabled={isUpdatingProfile}>
                  <Save size={18} />
                  <span>{isUpdatingProfile ? 'Saving...' : 'Save Changes'}</span>
                </PrimaryButton>
              </div>
            </form>
          </div>

          {/* Academic Metrics Section (Student Only — fully read-only) */}
          {user?.role === 'student' && (
            <div className="glass-card p-8 rounded-3xl border border-slate-200 shadow-sm bg-white">
              <div className="flex items-center space-x-3 border-b border-slate-100 pb-4 mb-6">
                <div className="p-2 bg-slate-100 rounded-xl">
                  <BookOpen size={18} className="text-slate-500" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Academic Metrics</h3>
                  <p className="text-xs text-slate-400 mt-0.5">All metrics are assigned by your faculty. Contact your faculty to update these values.</p>
                </div>
                <span className="ml-auto flex items-center space-x-1 text-[10px] font-bold text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-full">
                  <Lock size={10} />
                  <span>Read Only</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Attendance', value: profile?.attendancePercentage, suffix: '%', icon: Activity, color: profile?.attendancePercentage >= 75 ? 'emerald' : 'rose' },
                  { label: 'Assignment Marks', value: profile?.assignmentMarks, suffix: '/100', icon: BookOpen, color: 'indigo' },
                  { label: 'Internal Marks', value: profile?.internalMarks, suffix: '/100', icon: BookOpen, color: 'indigo' },
                  { label: 'Previous CGPA', value: profile?.previousCGPA, suffix: '/10', icon: Activity, color: 'brand' },
                  { label: 'Study Hours/Day', value: profile?.studyHours, suffix: 'hrs', icon: Activity, color: 'slate' },
                  { label: 'Backlogs', value: profile?.backlogs, suffix: '', icon: AlertCircle, color: profile?.backlogs > 0 ? 'rose' : 'emerald' },
                ].map(({ label, value, suffix, color }) => (
                  <div key={label} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-500">{label}</span>
                      <Lock size={10} className="text-slate-300" />
                    </div>
                    <div className="flex items-end space-x-1">
                      <span className={`text-2xl font-black ${
                        color === 'emerald' ? 'text-emerald-600' :
                        color === 'rose' ? 'text-rose-500' :
                        color === 'indigo' ? 'text-indigo-600' :
                        color === 'brand' ? 'text-brand-600' : 'text-slate-700'
                      }`}>
                        {value ?? '—'}
                      </span>
                      <span className="text-xs text-slate-400 pb-0.5">{suffix}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Token Usage Card — visible to all roles */}
          <div className="glass-card p-8 rounded-3xl border border-slate-200 shadow-sm bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-brand-50 rounded-xl">
                  <Zap size={18} className="text-brand-500" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">AI Copilot Usage</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Your Gemini token consumption — resets daily at midnight UTC.</p>
                </div>
              </div>
              <button
                onClick={refreshTokens}
                title="Refresh"
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-all"
              >
                <RefreshCw size={14} className={loadingTokens ? 'animate-spin' : ''} />
              </button>
            </div>

            {loadingTokens ? (
              <div className="flex justify-center py-8">
                <div className="h-6 w-6 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
              </div>
            ) : !tokenUsage ? (
              <p className="text-xs text-slate-400 text-center py-6">Could not load token usage data.</p>
            ) : (
              <div className="space-y-5">
                {/* Session */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-600">Session Tokens</span>
                    <span className="text-xs font-black text-slate-800">
                      {tokenUsage.session.used.toLocaleString()}
                      <span className="font-normal text-slate-400"> / {tokenUsage.session.limit.toLocaleString()}</span>
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        tokenUsage.session.pct > 80 ? 'bg-rose-500' :
                        tokenUsage.session.pct > 50 ? 'bg-amber-400' : 'bg-brand-500'
                      }`}
                      style={{ width: `${tokenUsage.session.pct}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 text-right">{tokenUsage.session.pct}% used this session</p>
                </div>

                {/* Daily */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-600">Daily Tokens</span>
                    <span className="text-xs font-black text-slate-800">
                      {tokenUsage.daily.used.toLocaleString()}
                      <span className="font-normal text-slate-400"> / {tokenUsage.daily.limit.toLocaleString()}</span>
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        tokenUsage.daily.pct > 80 ? 'bg-rose-500' :
                        tokenUsage.daily.pct > 50 ? 'bg-amber-400' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${tokenUsage.daily.pct}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 text-right">{tokenUsage.daily.pct}% of daily quota used</p>
                </div>

                {/* Summary row */}
                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Remaining Today</p>
                    <p className="text-lg font-black text-emerald-600 mt-1">
                      {(tokenUsage.daily.limit - tokenUsage.daily.used).toLocaleString()}
                    </p>
                    <p className="text-[9px] text-slate-400">tokens</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Session Used</p>
                    <p className="text-lg font-black text-brand-600 mt-1">
                      {tokenUsage.session.used.toLocaleString()}
                    </p>
                    <p className="text-[9px] text-slate-400">tokens</p>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-center">
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wide">Resets</p>
                    <p className="text-sm font-black text-slate-700 mt-1">Midnight</p>
                    <p className="text-[9px] text-slate-400">UTC daily</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Change Password Section */}
          <div className="glass-card p-8 rounded-3xl border border-slate-200 shadow-sm bg-white">
            <h3 className="text-lg font-bold text-slate-800 mb-6 border-b border-slate-100 pb-4">Security & Password</h3>
            
            {passStatus.message && (
              <div className={`mb-6 flex items-center space-x-3 p-4 rounded-xl text-sm border ${
                passStatus.type === 'error' 
                  ? 'bg-rose-50 text-rose-600 border-rose-200' 
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}>
                {passStatus.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
                <span>{passStatus.message}</span>
              </div>
            )}

            <form onSubmit={handlePasswordUpdate} className="space-y-6 max-w-md">
              <label className="space-y-2 text-sm font-semibold text-slate-600 block">
                <span>Current Password</span>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400 pointer-events-none">
                    <Lock size={18} />
                  </div>
                  <input 
                    type={showPass.current ? "text" : "password"} 
                    name="currentPassword" 
                    value={passForm.currentPassword} 
                    onChange={handlePassChange} 
                    className="glass-input w-full py-3 bg-slate-50 border-slate-200" 
                    style={{ paddingLeft: '2.75rem', paddingRight: '3rem' }}
                    placeholder="Enter your current password"
                    required 
                  />
                  <button type="button" onClick={() => togglePass('current')} className="absolute inset-y-0 right-0 flex items-center pr-4 text-slate-400 hover:text-slate-600 transition-colors">
                    {showPass.current ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              <label className="space-y-2 text-sm font-semibold text-slate-600 block">
                <span>New Password</span>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400 pointer-events-none">
                    <Lock size={18} />
                  </div>
                  <input 
                    type={showPass.new ? "text" : "password"} 
                    name="newPassword" 
                    value={passForm.newPassword} 
                    onChange={handlePassChange} 
                    className="glass-input w-full py-3 bg-slate-50 border-slate-200" 
                    style={{ paddingLeft: '2.75rem', paddingRight: '3rem' }}
                    placeholder="Create a new password"
                    required 
                  />
                  <button type="button" onClick={() => togglePass('new')} className="absolute inset-y-0 right-0 flex items-center pr-4 text-slate-400 hover:text-slate-600 transition-colors">
                    {showPass.new ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              <label className="space-y-2 text-sm font-semibold text-slate-600 block">
                <span>Confirm New Password</span>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400 pointer-events-none">
                    <Lock size={18} />
                  </div>
                  <input 
                    type={showPass.confirm ? "text" : "password"} 
                    name="confirmPassword" 
                    value={passForm.confirmPassword} 
                    onChange={handlePassChange} 
                    className="glass-input w-full py-3 bg-slate-50 border-slate-200" 
                    style={{ paddingLeft: '2.75rem', paddingRight: '3rem' }}
                    placeholder="Confirm your new password"
                    required 
                  />
                  <button type="button" onClick={() => togglePass('confirm')} className="absolute inset-y-0 right-0 flex items-center pr-4 text-slate-400 hover:text-slate-600 transition-colors">
                    {showPass.confirm ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              <div className="pt-2">
                <button 
                  type="submit" 
                  disabled={isUpdatingPass}
                  className="px-6 py-3 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-sm font-bold shadow-md shadow-slate-200 transition-all disabled:opacity-50 w-full md:w-auto"
                >
                  {isUpdatingPass ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>

        </div>
      </PageShell>
    </div>
  );
};

export default Profile;
