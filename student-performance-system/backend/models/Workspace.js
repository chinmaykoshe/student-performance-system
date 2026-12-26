const { createFirestoreModel } = require('../utils/firestoreModel');

const Project = createFirestoreModel('Project', 'projects', {
  title: { type: String, required: true },
  owner: { type: String, required: true },
  status: { type: String, enum: ['In progress', 'Planned', 'Review'], default: 'Planned' },
  dueDate: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const Task = createFirestoreModel('Task', 'tasks', {
  title: { type: String, required: true },
  priority: { type: String, enum: ['High', 'Medium', 'Low'], default: 'Medium' },
  due: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const Message = createFirestoreModel('Message', 'messages', {
  sender: { type: String, required: true },
  content: { type: String, required: true },
  timeString: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const Event = createFirestoreModel('Event', 'events', {
  title: { type: String, required: true },
  time: { type: String, required: true },
  date: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const TeamGroup = createFirestoreModel('TeamGroup', 'team_groups', {
  name: { type: String, required: true },
  ownership: { type: String, required: true },
  membersCount: { type: Number, default: 1 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = {
  Project,
  Task,
  Message,
  Event,
  TeamGroup
};
