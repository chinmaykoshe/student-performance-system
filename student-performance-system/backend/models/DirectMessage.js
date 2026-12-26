const { createFirestoreModel } = require('../utils/firestoreModel');

const DirectMessage = createFirestoreModel(
  'DirectMessage',
  'direct_messages',
  {
    sender: {
      type: 'ObjectId',
      ref: 'User',
      required: true
    },
    receiver: {
      type: 'ObjectId',
      ref: 'User',
      required: true
    },
    content: {
      type: String,
      required: [true, 'Message content cannot be empty'],
      trim: true
    },
    isRead: {
      type: Boolean,
      default: false
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }
);

module.exports = DirectMessage;
