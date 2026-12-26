import React, { useEffect, useState } from 'react';
import { api } from '../context/AuthContext';
import { TableCard, Badge, EmptyState, SectionHeader, IconButton } from './AdminUI';
import { BookOpen, Calendar, Trash2 } from 'lucide-react';

const AssessmentList = ({ refreshTrigger }) => {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const res = await api.get('/assessment-templates');
        if (res.data.success) {
          setTemplates(res.data.data);
        }
      } catch (err) {
        console.error('Failed to fetch templates', err);
      } finally {
        setLoading(false);
      }
    };
    fetchTemplates();
  }, [refreshTrigger]);

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this assessment?')) return;
    try {
      const res = await api.delete(`/assessment-templates/${id}`);
      if (res.data.success) {
        setTemplates(templates.filter(t => t._id !== id));
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete template');
    }
  };

  if (loading) return <div className="p-6 text-center text-slate-500">Loading templates...</div>;

  return (
    <div className="mt-10 space-y-6 max-w-4xl mx-auto pb-10">
      <SectionHeader 
        title="Created Assessments" 
        subtitle="Manage your assessment templates for students." 
      />

      {templates.length === 0 ? (
        <EmptyState 
          icon={<BookOpen size={24} />}
          title="No Assessments Created"
          description="You haven't created any assessments yet. Use the form above to generate your first assessment template."
        />
      ) : (
        <TableCard>
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4">Title</th>
                <th className="px-6 py-4">Questions</th>
                <th className="px-6 py-4">Created Date</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {templates.map((template) => (
                <tr key={template._id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-brand-50 text-brand-600 rounded-lg">
                        <BookOpen size={16} />
                      </div>
                      {template.title}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <Badge tone="brand">{template.questions?.length || 0} Questions</Badge>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 text-slate-500">
                      <Calendar size={14} />
                      {new Date(template.createdAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <IconButton onClick={() => handleDelete(template._id)} className="text-rose-500 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 size={16} />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableCard>
      )}
    </div>
  );
};

export default AssessmentList;
