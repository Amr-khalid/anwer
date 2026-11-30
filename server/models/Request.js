import mongoose from 'mongoose';

const RequestSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'عنوان الطلب مطلوب'],
      trim: true,
      maxlength: [100, 'العنوان يجب ألا يتجاوز 100 حرف'],
    },
    description: {
      type: String,
      required: false,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'فئة الطلب مطلوبة'],
      enum: [
        'roadside_emergencies',
        'home_disaster_control',
        'physical_assistance',
        'critical_logistics',
        'car_repair',
        'moving',
        'maintenance',
        'delivery',
        'queuing',
        'health',
        'shopping',
        'day_labor',
        'other'
      ],
      default: 'maintenance',
    },
    subService: {
      type: String,
      required: false,
      default: '',
      trim: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        default: [31.2357, 30.0444],
      },
      addressName: {
        type: String,
        required: true,
        default: 'موقع محدد على الخريطة',
      },
    },
    urgency: {
      type: String,
      enum: ['immediate', 'today', 'scheduled'],
      default: 'immediate',
    },
    // Optional Base64 data URI or object for attached voice note (WebM/Opus)
    voiceNote: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    // Transcribed speech-to-text text
    voiceTranscription: {
      type: String,
      default: '',
    },
    // Attached images stored as compressed Base64 or URLs (WebP/JPEG)
    images: {
      type: [String],
      default: [],
    },
    scheduledFor: {
      type: Date,
      default: null,
    },
    budget: {
      min: {
        type: Number,
        default: 100,
      },
      max: {
        type: Number,
        default: 300,
      },
      currency: {
        type: String,
        default: 'ج.م',
      },
    },
    status: {
      type: String,
      enum: ['open', 'assigned', 'in_progress', 'completed', 'cancelled'],
      default: 'open',
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false, // Allows guest/seed requests
    },
    requesterId: {
      type: String,
      default: '',
    },
    requesterName: {
      type: String,
      default: 'مستخدم محلي',
    },
    requesterPhone: {
      type: String,
      default: '',
    },
    requesterAvatar: {
      type: String,
      default: '',
    },
    assignedExecutor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedExecutorId: {
      type: String,
      default: '',
    },

    assignedExecutorName: {
      type: String,
      default: '',
    },
    assignedExecutorAvatar: {
      type: String,
      default: '',
    },
    assignedExecutorPhone: {
      type: String,
      default: '',
    },
    assignedExecutorRating: {
      type: Number,
      default: 4.9,
    },
    acceptedOffer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      default: null,
    },
    finalPrice: {
      type: Number,
      default: null,
    },
    assignedRoadDistanceKm: {
      type: Number,
      default: null,
    },
    assignedRoadDistanceFormatted: {
      type: String,
      default: '',
    },
    assignedDurationMin: {
      type: Number,
      default: null,
    },
    assignedRouteGeometry: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    routeUpdatedAt: {
      type: Date,
      default: null,
    },
    assignedTravelMode: {
      type: String,
      default: 'driving',
    },
    assignedExecutorLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        default: null,
      },
    },
    offersCount: {
      type: Number,
      default: 0,
    },
    securityPin: {
      type: String,
      default: '4821',
    },
    // Permission toggle to allow executors to preview route before submitting an offer
    allowRoutePreviewBeforeOffer: {
      type: Boolean,
      default: false,
    },
    // Cancellation fields
    cancelReason: {
      type: String,
      default: '',
    },
    cancelledBy: {
      type: String,
      enum: ['requester', 'executor', 'admin', null],
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    // Completion fields
    completedAt: {
      type: Date,
      default: null,
    },
    // Ratings (direct dashboard & nested compatibility fields)
    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    review: {
      type: String,
      default: '',
      trim: true,
    },
    tip: {
      type: Number,
      default: 0,
    },
    isRated: {
      type: Boolean,
      default: false,
    },
    ratedAt: {
      type: Date,
      default: null,
    },
    requesterRating: {
      score: { type: Number, min: 1, max: 5, default: null },
      comment: { type: String, default: '' },
      createdAt: { type: Date, default: null },
    },
    executorRating: {
      score: { type: Number, min: 1, max: 5, default: null },
      comment: { type: String, default: '' },
      createdAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
  }
);

// Geospatial index for nearby queries
RequestSchema.index({ location: '2dsphere' });
RequestSchema.index({ status: 1, category: 1, createdAt: -1 });
RequestSchema.index({ requester: 1, createdAt: -1 });
RequestSchema.index({ assignedExecutor: 1, createdAt: -1 });

if (mongoose.models.Request && !mongoose.models.Request.schema?.paths?.images) {
  delete mongoose.models.Request;
}

export default mongoose.models.Request || mongoose.model('Request', RequestSchema);
