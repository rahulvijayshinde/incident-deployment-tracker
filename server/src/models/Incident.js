import mongoose from 'mongoose';

export const INCIDENT_SEVERITIES = ['low', 'medium', 'high', 'critical'];
export const INCIDENT_STATUSES = ['open', 'investigating', 'resolved', 'closed'];

const incidentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  description: {
    type: String,
    trim: true,
    default: '',
    maxlength: 5000
  },
  severity: {
    type: String,
    enum: INCIDENT_SEVERITIES,
    default: 'medium'
  },
  status: {
    type: String,
    enum: INCIDENT_STATUSES,
    default: 'open'
  },
  affectedService: {
    type: String,
    required: true,
    trim: true
  },
  reportedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, {
  timestamps: true
});

export default mongoose.model('Incident', incidentSchema);
