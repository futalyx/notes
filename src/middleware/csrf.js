const crypto = require('node:crypto');
const config = require('../config');

const COOKIE_NAME = 'notas_csrf';

function assinaturaToken(valor) {
  return crypto
    .createHmac('sha256', config.csrfSecret)
    .update(valor)
    .digest('base64url');
}

function tokensIguais(recebido, esperado) {
  const recebidoBuffer = Buffer.from(String(recebido || ''), 'utf8');
  const esperadoBuffer = Buffer.from(String(esperado || ''), 'utf8');

  return (
    recebidoBuffer.length === esperadoBuffer.length &&
    crypto.timingSafeEqual(recebidoBuffer, esperadoBuffer)
  );
}

function obterTokenAssinado(req) {
  const valor = req.cookies[COOKIE_NAME];
  if (!valor || typeof valor !== 'string') {
    return null;
  }

  const separador = valor.lastIndexOf('.');
  if (separador < 1) {
    return null;
  }

  const token = valor.slice(0, separador);
  const assinatura = valor.slice(separador + 1);
  return tokensIguais(assinatura, assinaturaToken(token)) ? token : null;
}

function csrfProtection(req, res, next) {
  let token = obterTokenAssinado(req);

  if (!token) {
    token = crypto.randomBytes(32).toString('base64url');
    const cookieValue = `${token}.${assinaturaToken(token)}`;
    res.cookie(COOKIE_NAME, cookieValue, {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.isProduction,
      path: '/'
    });
  }

  req.csrfToken = () => token;
  res.locals.csrfToken = token;

  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    return next();
  }

  const tokenRecebido = req.body?._csrf || req.get('x-csrf-token');
  if (!tokensIguais(tokenRecebido, token)) {
    const erro = new Error('Pedido recusado por falha na validação CSRF.');
    erro.status = 403;
    erro.code = 'CSRF_INVALIDO';
    return next(erro);
  }

  return next();
}

module.exports = csrfProtection;
