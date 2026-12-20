import Deployment from '../models/Deployment.js';

const mutableFields = ['service', 'version', 'environment', 'status', 'incident'];

const pickFields = (source, fields) => Object.fromEntries(
  fields
    .filter((field) => Object.prototype.hasOwnProperty.call(source, field))
    .map((field) => [field, source[field]])
);

export const listDeployments = async (req, res) => {
  const filters = {};
  if (req.query.status) filters.status = req.query.status;
  if (req.query.environment) filters.environment = req.query.environment;
  if (req.query.service) filters.service = req.query.service;

  const deployments = await Deployment.find(filters);
  return res.json({ success: true, count: deployments.length, data: deployments });
};

export const getDeployment = async (req, res) => {
  const deployment = await Deployment.findById(req.params.id);
  if (!deployment) {
    return res.status(404).json({ success: false, message: 'Deployment not found' });
  }
  return res.json({ success: true, data: deployment });
};

export const createDeployment = async (req, res) => {
  const deployment = await Deployment.create({
    ...pickFields(req.body, mutableFields),
    deployedBy: req.user._id
  });
  return res.status(201).json({ success: true, data: deployment });
};

export const updateDeployment = async (req, res) => {
  let updates = pickFields(req.body, mutableFields);
  if (req.method === 'PUT') {
    updates = {
      service: req.body.service,
      version: req.body.version,
      environment: req.body.environment,
      status: req.body.status,
      incident: req.body.incident ?? null
    };
  }

  const deployment = await Deployment.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true
  });
  if (!deployment) {
    return res.status(404).json({ success: false, message: 'Deployment not found' });
  }
  return res.json({ success: true, data: deployment });
};

export const updateDeploymentStatus = async (req, res) => {
  const deployment = await Deployment.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true, runValidators: true }
  );
  if (!deployment) {
    return res.status(404).json({ success: false, message: 'Deployment not found' });
  }
  return res.json({ success: true, data: deployment });
};

export const deleteDeployment = async (req, res) => {
  const deployment = await Deployment.findByIdAndDelete(req.params.id);
  if (!deployment) {
    return res.status(404).json({ success: false, message: 'Deployment not found' });
  }
  return res.json({ success: true, message: 'Deployment deleted' });
};
