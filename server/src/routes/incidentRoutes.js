import { body, param, query, validationResult } from 'express-validator';
import { Router } from 'express';
import {
  createIncident,
  deleteIncident,
  getIncident,
  listIncidents,
  updateIncident,
  updateIncidentStatus
} from '../controllers/incidentController.js';
import authMiddleware from '../middleware/authMiddleware.js';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../models/Incident.js';

const router = Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  return next();
};

const idValidation = param('id').isMongoId().withMessage('Invalid incident id');
const optionalIncidentFields = [
  body('title').optional().trim().notEmpty().isLength({ max: 200 }),
  body('description').optional().trim().isLength({ max: 5000 }),
  body('severity').optional().isIn(INCIDENT_SEVERITIES),
  body('status').optional().isIn(INCIDENT_STATUSES),
  body('affectedService').optional().trim().notEmpty(),
  body('assignedTo').optional({ nullable: true }).isMongoId()
];

router.use(authMiddleware);

router.get(
  '/',
  [
    query('status').optional().isIn(INCIDENT_STATUSES),
    query('severity').optional().isIn(INCIDENT_SEVERITIES),
    query('service').optional().trim().notEmpty()
  ],
  validate,
  listIncidents
);
router.get('/:id', idValidation, validate, getIncident);
router.post(
  '/',
  [
    body('title').trim().notEmpty().isLength({ max: 200 }),
    body('description').optional().trim().isLength({ max: 5000 }),
    body('severity').optional().isIn(INCIDENT_SEVERITIES),
    body('status').optional().isIn(INCIDENT_STATUSES),
    body('affectedService').trim().notEmpty(),
    body('assignedTo').optional({ nullable: true }).isMongoId()
  ],
  validate,
  createIncident
);
router.patch(
  '/:id/status',
  [idValidation, body('status').isIn(INCIDENT_STATUSES)],
  validate,
  updateIncidentStatus
);
router.patch('/:id', [idValidation, ...optionalIncidentFields], validate, updateIncident);
router.put(
  '/:id',
  [
    idValidation,
    body('title').trim().notEmpty().isLength({ max: 200 }),
    body('description').optional().trim().isLength({ max: 5000 }),
    body('severity').isIn(INCIDENT_SEVERITIES),
    body('status').isIn(INCIDENT_STATUSES),
    body('affectedService').trim().notEmpty(),
    body('assignedTo').optional({ nullable: true }).isMongoId()
  ],
  validate,
  updateIncident
);
router.delete('/:id', idValidation, validate, deleteIncident);

export default router;
