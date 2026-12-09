const { body, param, query } = require('express-validator');

function normalizarEtiquetas(valor) {
  const valores = Array.isArray(valor) ? valor : String(valor || '').split(',');
  return [...new Set(valores.map((item) => String(item).trim()).filter(Boolean))];
}

const noteBodyRules = [
  body('titulo')
    .isString()
    .withMessage('O título deve ser texto.')
    .trim()
    .notEmpty()
    .withMessage('O título é obrigatório.')
    .isLength({ max: 200 })
    .withMessage('O título não pode exceder 200 caracteres.'),
  body('conteudo')
    .isString()
    .withMessage('O conteúdo deve ser texto.')
    .trim()
    .notEmpty()
    .withMessage('O conteúdo é obrigatório.')
    .isLength({ max: 10000 })
    .withMessage('O conteúdo não pode exceder 10 000 caracteres.'),
  body('etiquetas')
    .optional({ checkFalsy: true })
    .custom(
      (valor) =>
        typeof valor === 'string' ||
        (Array.isArray(valor) && valor.every((item) => typeof item === 'string'))
    )
    .withMessage('As etiquetas devem ser texto ou uma lista de textos.')
    .customSanitizer(normalizarEtiquetas)
    .custom((etiquetas) => etiquetas.length <= 10)
    .withMessage('Uma nota pode ter, no máximo, 10 etiquetas.')
    .custom((etiquetas) => etiquetas.every((etiqueta) => etiqueta.length <= 50))
    .withMessage('Cada etiqueta não pode exceder 50 caracteres.'),
  body('etiquetas').default([]).customSanitizer(normalizarEtiquetas),
  body('fixada')
    .optional({ values: 'falsy' })
    .customSanitizer((valor) => {
      if (valor === true || valor === 'true' || valor === 'on') {
        return true;
      }
      if (valor === 'false' || valor === 'off') {
        return false;
      }
      return valor;
    })
    .isBoolean()
    .withMessage('O estado fixado deve ser verdadeiro ou falso.'),
  body('fixada').default(false).toBoolean()
];

const idRules = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('O identificador da nota é inválido.')
    .toInt()
];

const listRules = [
  query('q')
    .optional()
    .isString()
    .withMessage('A pesquisa deve ser texto.')
    .trim()
    .isLength({ max: 200 })
    .withMessage('A pesquisa não pode exceder 200 caracteres.'),
  query('etiqueta')
    .optional()
    .isString()
    .withMessage('A etiqueta deve ser texto.')
    .trim()
    .isLength({ max: 50 })
    .withMessage('A etiqueta não pode exceder 50 caracteres.'),
  query('pagina')
    .optional()
    .isInt({ min: 1, max: 100000 })
    .withMessage('A página é inválida.')
    .toInt()
];

module.exports = { idRules, listRules, noteBodyRules };
