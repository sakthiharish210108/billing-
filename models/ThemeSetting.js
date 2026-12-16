import mongoose from 'mongoose';

const themeSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'domain-theme',
      unique: true,
    },
    presetName: {
      type: String,
      default: 'Classic Glory',
      trim: true,
    },
    primary60: {
      type: String,
      default: '#F8FAFC',
      trim: true,
    },
    secondary30: {
      type: String,
      default: '#1E1B4B',
      trim: true,
    },
    accent10: {
      type: String,
      default: '#14B8A6',
      trim: true,
    },
    updatedBy: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

export default mongoose.models.ThemeSetting ||
  mongoose.model('ThemeSetting', themeSettingSchema);
