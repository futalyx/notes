const express = require('express');
const controller = require('../controllers/notas-api');
const { idRules, listRules, noteBodyRules } = require('../validators/notas');
const asyncHandler = require('../utils/async-handler');

const router = express.Router();

router.get('/csrf', (req, res) => res.json({ csrfToken: req.csrfToken() }));
router.get('/notas', listRules, asyncHandler(controller.list));
router.get('/notas/:id', idRules, asyncHandler(controller.show));
router.post('/notas', noteBodyRules, asyncHandler(controller.create));
router.put('/notas/:id', idRules, noteBodyRules, asyncHandler(controller.update));
router.delete('/notas/:id', idRules, asyncHandler(controller.remove));

module.exports = router;
