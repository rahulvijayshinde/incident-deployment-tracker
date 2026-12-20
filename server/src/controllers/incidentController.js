import Deployment from '../models/Deployment.js';
import Incident from '../models/Incident.js';

const mutableFields = [
  'title',
  'description',
  'severity',
  'status',
  'affectedService',
  'assignedTo'
];

const pickFields = (source, fields) => Object.fromEntries(
  fields
    .filter((field) => Object.prototype.hasOwnProperty.call(source, field))
    .map((field) => [field, source[field]])
);

export const listIncidents = async (req, res) => {
  const filters = {};
  if (req.query.status) filters.status = req.query.status;
  if (req.query.severity) filters.severity = req.query.severity;
  if (req.query.service) filters.affectedService = req.query.service;

  const incidents = await Incident.find(filters);
  return res.json({ success: true, count: incidents.length, data: incidents });
};

export const getIncident = async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    return res.status(404).json({ success: false, message: 'Incident not found' });
  }
  return res.json({ success: true, data: incident });
};

export const createIncident = async (req, res) => {
  const incident = await Incident.create({
    ...pickFields(req.body, mutableFields),
    reportedBy: req.user._id
  });
  return res.status(201).json({ success: true, data: incident });
};

export const updateIncident = async (req, res) => {
  let updates = pickFields(req.body, mutableFields);
  if (req.method === 'PUT') {
    updates = {
      title: req.body.title,
      description: req.body.description || '',
      severity: req.body.severity,
      status: req.body.status,
      affectedService: req.body.affectedService,
      assignedTo: req.body.assignedTo ?? null
    };
  }

  const incident = await Incident.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true
  });
  if (!incident) {
    return res.status(404).json({ success: false, message: 'Incident not found' });
  }
  return res.json({ success: true, data: incident });
};

export const updateIncidentStatus = async (req, res) => {
  const incident = await Incident.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true, runValidators: true }
  );
  if (!incident) {
    return res.status(404).json({ success: false, message: 'Incident not found' });
  }
  return res.json({ success: true, data: incident });
};

export const deleteIncident = async (req, res) => {
  await Deployment.updateMany(
    { incident: req.params.id },
    { $set: { incident: null } }
  );
  const incident = await Incident.findByIdAndDelete(req.params.id);
  if (!incident) {
    return res.status(404).json({ success: false, message: 'Incident not found' });
  }
  return res.json({ success: true, message: 'Incident deleted' });
};
