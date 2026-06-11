import { Router } from 'express';
import { CourseController } from '../controllers/CourseController';

const router = Router();
const controller = new CourseController();

router.get('/', controller.getAll);
router.get('/catalog/programs', controller.getProgramCatalog);
router.get('/department/:department', controller.getByDepartment);
router.get('/semester/:semester/:year', controller.getBySemester);
router.get('/:id', controller.getById);
router.post('/', controller.create);
router.put('/:id', controller.update);
router.delete('/:id', controller.delete);

export default router;