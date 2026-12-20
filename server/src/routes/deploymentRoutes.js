import { body, param, query, validationResult } from 'express-validator';
import { Router } from 'express';
import {
  createDeployment,
  deleteDeployment,
  getDeployment,
  listDeployments,
  updateDeployment,
  updateDeploymentStatus
} from '../controllers/deploymentController.js';
import authMiddleware from '../middleware/authMiddleware.js';
import { DEPLOYMENT_STATUSES } from '../models/Deployment.js';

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

const idValidation = param('id').isMongoId().withMessage('Invalid deployment id');
const optionalDeploymentFields = [
  body('service').optional().trim().notEmpty(),
  body('version').optional().trim().notEmpty(),
  body('environment').optional().trim().notEmpty(),
  body('status').optional().isIn(DEPLOYMENT_STATUSES),
  body('incident').optional({ nullable: true }).isMongoId()
];

router.use(authMiddleware);

router.get(
  '/',
  [
    query('status').optional().isIn(DEPLOYMENT_STATUSES),
    query('environment').optional().trim().notEmpty(),
    query('service').optional().trim().notEmpty()
  ],
  validate,
  listDeployments
);
router.get('/:id', idValidation, validate, getDeployment);
router.post(
  '/',
  [
    body('service').trim().notEmpty(),
    body('version').trim().notEmpty(),
    body('environment').trim().notEmpty(),
    body('status').optional().isIn(DEPLOYMENT_STATUSES),
    body('incident').optional({ nullable: true }).isMongoId()
  ],
  validate,
  createDeployment
);
router.patch(
  '/:id/status',
  [idValidation, body('status').isIn(DEPLOYMENT_STATUSES)],
  validate,
  updateDeploymentStatus
);
router.patch('/:id', [idValidation, ...optionalDeploymentFields], validate, updateDeployment);
router.put(
  '/:id',
  [
    idValidation,
    body('service').trim().notEmpty(),
    body('version').trim().notEmpty(),
    body('environment').trim().notEmpty(),
    body('status').isIn(DEPLOYMENT_STATUSES),
    body('incident').optional({ nullable: true }).isMongoId()
  ],
  validate,
  updateDeployment
);
router.delete('/:id', idValidation, validate, deleteDeployment);

export default router;
