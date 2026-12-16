import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/session', requireAuth, (req, res) => {
  res.status(200).json({
    authenticated: true,
    user: req.user.toSafeObject(),
    storageMode: 'local-indexeddb-prototype',
  });
});

export default router;
