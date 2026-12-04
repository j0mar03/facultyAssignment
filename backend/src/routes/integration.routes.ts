import { Router } from 'express';
import { IntegrationController } from '../controllers/IntegrationController';

const router = Router();
const controller = new IntegrationController();

router.get('/faculty-load', controller.getFacultyLoad);

export default router;
