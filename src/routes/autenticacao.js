const express = require('express');
const { body } = require('express-validator');
const controller = require('../controllers/autenticacao');
const asyncHandler = require('../utils/async-handler');
const { exigirAutenticacao } = require('../middleware/autenticacao');

const router = express.Router();
const email = body('email').isString().bail().trim().isEmail()
  .withMessage('Introduza um email válido.').isLength({ max: 254 })
  .withMessage('O email não pode exceder 254 caracteres.').toLowerCase();
const entrada = body('palavra_passe').isString().bail().isLength({ min: 1, max: 128 })
  .withMessage('Introduza a palavra-passe.');
const registo = body('palavra_passe').isString().bail().isLength({ min: 12, max: 128 })
  .withMessage('A palavra-passe deve ter entre 12 e 128 caracteres.');

router.get('/entrar', controller.entrarFormulario);
router.post('/entrar', email, entrada, asyncHandler(controller.entrar));
router.get('/registar', controller.registoFormulario);
router.post('/registar', email, registo, asyncHandler(controller.registar));
router.post('/sair', exigirAutenticacao, controller.sair);

module.exports = router;
