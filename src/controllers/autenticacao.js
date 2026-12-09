const { matchedData, validationResult } = require('express-validator');
const utilizadores = require('../services/utilizadores');

function mostrarFormulario(req, res, modo, erros = [], email = '') {
  return res.render('autenticacao', {
    titulo: modo === 'registo' ? 'Criar conta' : 'Iniciar sessão',
    modo,
    erros,
    email,
    csrfToken: req.csrfToken()
  });
}

function entrarFormulario(req, res) {
  return mostrarFormulario(req, res, 'entrada');
}

function registoFormulario(req, res) {
  return mostrarFormulario(req, res, 'registo');
}

function iniciarSessao(req, utilizador) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((erro) => {
      if (erro) return reject(erro);
      req.session.utilizador = utilizador;
      return req.session.save((erroAoGuardar) => erroAoGuardar ? reject(erroAoGuardar) : resolve());
    });
  });
}

async function entrar(req, res) {
  const erros = validationResult(req);
  if (!erros.isEmpty()) {
    return res.status(422).render('autenticacao', {
      titulo: 'Iniciar sessão', modo: 'entrada', erros: erros.array(),
      email: typeof req.body.email === 'string' ? req.body.email : '',
      csrfToken: req.csrfToken()
    });
  }
  const { email, palavra_passe: palavraPasse } = matchedData(req);
  const utilizador = await utilizadores.autenticar(email, palavraPasse);
  if (!utilizador) {
    return res.status(401).render('autenticacao', {
      titulo: 'Iniciar sessão', modo: 'entrada',
      erros: [{ msg: 'Email ou palavra-passe incorretos.' }],
      email, csrfToken: req.csrfToken()
    });
  }
  await iniciarSessao(req, utilizador);
  return res.redirect(303, '/');
}

async function registar(req, res) {
  const erros = validationResult(req);
  if (!erros.isEmpty()) {
    return res.status(422).render('autenticacao', {
      titulo: 'Criar conta', modo: 'registo', erros: erros.array(),
      email: typeof req.body.email === 'string' ? req.body.email : '',
      csrfToken: req.csrfToken()
    });
  }
  const { email, palavra_passe: palavraPasse } = matchedData(req);
  let utilizador;
  try {
    utilizador = await utilizadores.registar(email, palavraPasse);
  } catch (erro) {
    if (erro.code !== '23505') throw erro;
    return res.status(409).render('autenticacao', {
      titulo: 'Criar conta', modo: 'registo',
      erros: [{ msg: 'Não foi possível criar a conta com este email.' }],
      email, csrfToken: req.csrfToken()
    });
  }
  await iniciarSessao(req, utilizador);
  return res.redirect(303, '/');
}

function sair(req, res, next) {
  req.session.destroy((erro) => {
    if (erro) return next(erro);
    res.clearCookie('notas_sessao', { path: '/' });
    return res.redirect(303, '/entrar');
  });
}

module.exports = { entrar, entrarFormulario, registar, registoFormulario, sair };
