const express = require('express');
const controller = require('../controllers/notas-web');
const { idRules, listRules, noteBodyRules } = require('../validators/notas');
const asyncHandler = require('../utils/async-handler');

const router = express.Router();

router.get('/', listRules, asyncHandler(controller.list));
router.get('/notas/nova', controller.newForm);
router.post('/notas', noteBodyRules, asyncHandler(controller.create));
router.get('/notas/:id', idRules, asyncHandler(controller.show));
router.get('/notas/:id/editar', idRules, asyncHandler(controller.editForm));
router.post('/notas/:id/editar', idRules, noteBodyRules, asyncHandler(controller.update));
router.post('/notas/:id/fixar', idRules, asyncHandler(controller.togglePinned));
router.post('/notas/:id/apagar', idRules, asyncHandler(controller.remove));

module.exports = router;
