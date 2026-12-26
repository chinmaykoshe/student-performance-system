import React, { useState } from 'react';
import Header from '../components/Header';
import { PageShell } from '../components/AdminUI';
import AssessmentCreator from '../components/AssessmentCreator';
import AssessmentList from '../components/AssessmentList';
import EnrollmentManager from '../components/EnrollmentManager';
import { PlusCircle, Users, BookOpen } from 'lucide-react';

const TABS = [
  { id: 'create', label: 'Create & Manage', icon: PlusCircle },
  { id: 'enrollments', label: 'Enrollments', icon: Users },
];

const FacultyCreateAssessment = () => {
  const [refreshList, setRefreshList] = useState(0);
  const [activeTab, setActiveTab] = useState('create');

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50 text-slate-900">
      <Header title="Assessment Centre" />
      <PageShell maxWidth="max-w-7xl">

        {/* Tabs */}
        <div className="flex items-center space-x-1 bg-white border border-slate-200 rounded-2xl p-1 w-fit mb-6 shadow-sm">
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-white shadow-md'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                }`}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'create' && (
          <div className="space-y-8">
            <AssessmentCreator onAssessmentCreated={() => setRefreshList(prev => prev + 1)} />
            <AssessmentList refreshTrigger={refreshList} />
          </div>
        )}

        {activeTab === 'enrollments' && (
          <EnrollmentManager />
        )}

      </PageShell>
    </div>
  );
};

export default FacultyCreateAssessment;
