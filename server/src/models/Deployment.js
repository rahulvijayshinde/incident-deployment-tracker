import mongoose from 'mongoose';

export const DEPLOYMENT_STATUSES = [
  'planned',
  'in-progress',
  'succeeded',
  'failed',
  'rolled-back'
];

const deploymentSchema = new mongoose.Schema({
  service: {
    type: String,
    required: true,
    trim: true
  },
  version: {
    type: String,
    required: true,
    trim: true
  },
  environment: {
    type: String,
    required: true,
    trim: true
  },
  status: {
    type: String,
    enum: DEPLOYMENT_STATUSES,
    default: 'planned'
  },
  deployedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  incident: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Incident',
    default: null
  }
}, {
  timestamps: true
});

export default mongoose.model('Deployment', deploymentSchema);
