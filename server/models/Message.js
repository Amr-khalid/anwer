import mongoose from 'mongoose';

const MessageSchema = new mongoose.Schema(
  {
    senderId: {
      type: String,
      required: true,
      index: true,
    },
    senderName: {
      type: String,
      required: true,
    },
    senderAvatar: {
      type: String,
      default: '',
    },
    senderRole: {
      type: String,
      enum: ['requester', 'executor', 'admin', 'charity_admin', 'volunteer'],
      default: 'requester',
    },
    recipientId: {
      type: String,
      required: true,
      index: true,
    },
    recipientName: {
      type: String,
      required: true,
    },
    recipientAvatar: {
      type: String,
      default: '',
    },
    requestId: {
      type: String,
      default: '',
      index: true,
    },
    requestTitle: {
      type: String,
      default: '',
    },
    text: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    archivedBy: {
      type: [String],
      default: [],
      index: true,
    },
    deletedBy: {
      type: [String],
      default: [],
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for fast retrieval of thread and unread count
MessageSchema.index({ requestId: 1, createdAt: 1 });
MessageSchema.index({ senderId: 1, recipientId: 1, createdAt: 1 });
MessageSchema.index({ recipientId: 1, isRead: 1 });

export default mongoose.models.Message || mongoose.model('Message', MessageSchema);
