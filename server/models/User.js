import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'الاسم مطلوب'],
      trim: true,
      maxlength: [60, 'الاسم يجب ألا يتجاوز 60 حرفاً'],
    },
    email: {
      type: String,
      required: [true, 'البريد الإلكتروني مطلوب'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: [true, 'رقم الهاتف مطلوب'],
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'كلمة المرور مطلوبة'],
      select: false,
    },
    avatar: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['client', 'craftsman', 'requester', 'executor', 'both', 'super_admin', 'charity_admin'],
      default: 'client',
    },
    accountStatus: {
      type: String,
      enum: ['active', 'pending_approval', 'rejected', 'suspended'],
      default: 'active',
    },
    nationalId: {
      frontImage: { type: String, default: '' },
      backImage: { type: String, default: '' },
      idNumber: { type: String, default: '' },
      isUploaded: { type: Boolean, default: false },
      uploadedAt: { type: Date },
      verifiedAt: { type: Date },
      verifiedBy: { type: String, default: '' },
    },
    craftsmanProfile: {
      profession: {
        type: String,
        enum: ['plumbing', 'carpentry', 'electricity', 'hvac', 'automotive', 'painting', 'blacksmithing', 'appliances', 'other'],
        default: 'other',
      },
      professionLabelAr: { type: String, default: '' },
      experienceYears: { type: Number, default: 0 },
      workZones: { type: [String], default: [] },
      certificateImages: { type: [String], default: [] },
      portfolioImages: { type: [String], default: [] },
      bio: { type: String, default: '' },
      rejectionReason: { type: String, default: '' },
      reviewedAt: { type: Date },
      reviewedBy: { type: String, default: '' },
    },
    centerId: {
      type: String,
      default: '',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [31.2357, 30.0444], // Default Cairo coordinates
      },
      addressName: {
        type: String,
        default: 'القاهرة، مصر',
      },
    },
    isOnline: {
      type: Boolean,
      default: true,
    },
    isVerified: {
      type: Boolean,
      default: true,
    },
    rating: {
      average: {
        type: Number,
        default: 0,
        min: 0,
        max: 5,
      },
      count: {
        type: Number,
        default: 0,
      },
    },
    reviews: [
      {
        requestId: { type: String, default: '' },
        requestTitle: { type: String, default: '' },
        reviewerId: { type: String, default: '' },
        reviewerName: { type: String, default: '' },
        rating: { type: Number, min: 1, max: 5, required: true },
        comment: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    skills: {
      type: [String],
      default: [],
    },
    bio: {
      type: String,
      default: '',
    },
    completedTasksCount: {
      type: Number,
      default: 0,
    },
    isProviderMode: {
      type: Boolean,
      default: false,
    },
    kycStatus: {
      type: String,
      enum: ['pending', 'verified', 'unverified'],
      default: 'verified',
    },
    sosContacts: [
      {
        id: { type: String, default: () => Date.now().toString() },
        name: { type: String, required: true },
        phone: { type: String, required: true },
        relation: { type: String, default: '' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Geospatial index on location
UserSchema.index({ location: '2dsphere' });

export default mongoose.models.User || mongoose.model('User', UserSchema);
