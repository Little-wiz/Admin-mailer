import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  listTemplates,
  getTemplate,
  saveTemplate,
  deleteTemplate,
  id,
} from '../store.js';

const router = Router();

// GET /api/templates
router.get('/', requireAuth, (req, res) => {
  res.json({ templates: listTemplates(req.user.id) });
});

// POST /api/templates  — create or update (saves drafts & reusable templates)
router.post('/', requireAuth, (req, res) => {
  const { templateId, name, subject, bodyHtml } = req.body || {};
  if (!name) return res.status(400).json({ error: 'A name is required.' });

  const existing = templateId ? getTemplate(req.user.id, templateId) : null;
  const template = {
    id: existing ? existing.id : id(),
    userId: req.user.id,
    name,
    subject: subject || '',
    bodyHtml: bodyHtml || '',
    createdAt: existing ? existing.createdAt : Date.now(),
    updatedAt: Date.now(),
  };
  saveTemplate(template);
  res.json({ template });
});

// DELETE /api/templates/:id
router.delete('/:id', requireAuth, (req, res) => {
  const ok = deleteTemplate(req.user.id, req.params.id);
  if (!ok) return res.status(404).json({ error: 'Template not found.' });
  res.json({ ok: true });
});

export default router;
