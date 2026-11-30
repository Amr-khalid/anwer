import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false, // Optional to support guest/demo IDs
    },
    recipientId: {
      type: String,
      default: '',
    },
    type: {
      type: String,
      enum: [
        'OFFER_RECEIVED',
        'OFFER_ACCEPTED',
        'OFFER_REJECTED',
        'COUNTER_OFFER_RECEIVED',
        'COUNTER_OFFER_ACCEPTED',
        'COUNTER_OFFER_REJECTED',
        'EXECUTION_STARTED',
        'TASK_COMPLETED',
        'TASK_CANCELLED',
        'SYSTEM',
      ],
      required: true,
      default: 'SYSTEM',
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    relatedRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Request',
      required: false,
    },
    relatedRequestId: {
      type: String,
      default: '',
    },
    relatedOffer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      required: false,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

NotificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
NotificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });

export default mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
