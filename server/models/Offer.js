import mongoose from 'mongoose';

const OfferSchema = new mongoose.Schema(
  {
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Request',
      required: [true, 'معرف الطلب مطلوب'],
    },
    executor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
    },
    executorId: {
      type: String,
      default: '',
    },
    executorName: {
      type: String,
      required: true,
      default: 'منفذ معتمد',
    },
    executorAvatar: {
      type: String,
      default: '',
    },

    executorRating: {
      type: Number,
      default: 4.9,
    },
    executorPhone: {
      type: String,
      default: '',
    },
    price: {
      type: Number,
      required: [true, 'السعر المقترح مطلوب'],
    },
    currency: {
      type: String,
      default: 'ج.م',
    },
    estimatedArrivalMinutes: {
      type: Number,
      required: [true, 'الوقت المتوقع للوصول مطلوب بالدقائق'],
      default: 15,
    },
    message: {
      type: String,
      default: 'أنا قريب منك وجاهز للبدء فوراً بالمعدات اللازمة.',
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected', 'withdrawn'],
      default: 'pending',
    },
    travelMode: {
      type: String,
      enum: ['driving', 'motorcycle', 'walking'],
      default: 'driving',
    },
    distanceKm: {
      type: Number,
      default: null,
    },
    formattedDistance: {
      type: String,
      default: '',
    },
    executorCoordinates: {
      type: [Number], // [lng, lat]
      default: null,
    },
    // Counter-Offer (Negotiation) fields
    counterPrice: {
      type: Number,
      default: null,
    },
    counterStatus: {
      type: String,
      enum: ['none', 'pending', 'accepted', 'rejected'],
      default: 'none',
    },
    counterMessage: {
      type: String,
      default: '',
    },
    counterUpdatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

OfferSchema.index({ request: 1, createdAt: -1 });
OfferSchema.index({ executor: 1, createdAt: -1 });

export default mongoose.models.Offer || mongoose.model('Offer', OfferSchema);

