import mongoose from 'mongoose';

const RegisteredVolunteerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  availableDays: { type: [String], default: [] },
  skills: { type: String, default: '' },
  notes: { type: String, default: '' },
  registeredAt: { type: Date, default: Date.now },
});

const VolunteerCenterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'اسم المركز أو الجمعية مطلوب'],
      trim: true,
    },
    type: {
      type: String,
      enum: ['charity', 'orphanage', 'food_bank', 'hospital', 'education', 'elderly_care', 'environment', 'other'],
      default: 'charity',
    },
    organizationName: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'وصف النشاط أو الفرصة التطوعية مطلوب'],
      trim: true,
    },
    neededRoles: {
      type: [String],
      default: ['مساعدة عامة'],
    },
    skillsRequired: {
      type: [String],
      default: ['التعاون وحب الخير'],
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: [31.1107, 30.9388], // Kafr El-Sheikh [lng, lat]
      },
      addressName: {
        type: String,
        default: 'كفر الشيخ',
        trim: true,
      },
    },
    urgency: {
      type: String,
      enum: ['urgent', 'regular', 'event'],
      default: 'regular',
    },
    urgencyLabel: {
      type: String,
      default: '',
      trim: true,
    },
    volunteersNeeded: {
      type: Number,
      default: 10,
    },
    volunteersRegistered: {
      type: Number,
      default: 0,
    },
    schedule: {
      type: String,
      default: 'مفتوح طوال الأسبوع',
      trim: true,
    },
    contactPerson: {
      type: String,
      default: '',
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    whatsapp: {
      type: String,
      default: '',
      trim: true,
    },
    perks: {
      type: [String],
      default: ['شهادة تقدير وتطوع'],
    },
    registeredList: [RegisteredVolunteerSchema],
    verified: {
      type: Boolean,
      default: true,
    },
    rating: {
      type: Number,
      default: 5.0,
    },
  },
  {
    timestamps: true,
  }
);

const VolunteerCenterModel =
  mongoose.models.VolunteerCenter || mongoose.model('VolunteerCenter', VolunteerCenterSchema);

export default VolunteerCenterModel;

