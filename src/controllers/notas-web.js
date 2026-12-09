const { matchedData, validationResult } = require('express-validator');
const config = require('../config');
const notas = require('../services/notas');

const COOKIE_NOTA_CRIADA = 'nota_criada';

function criarErroNaoEncontrado() {
  const erro = new Error('A nota não existe.');
  erro.status = 404;
  return erro;
}

function renderFormData(req) {
  const erros = validationResult(req);
  return {
    erros: erros.array(),
    nota: {
      titulo: req.body.titulo || '',
      conteudo: req.body.conteudo || '',
      etiquetas: req.body.etiquetas || [],
      fixada: Boolean(req.body.fixada)
    },
    csrfToken: req.csrfToken()
  };
}

function paginasVisiveis(atual, total) {
  const numeros = new Set([1, total]);
  for (let numero = atual - 2; numero <= atual + 2; numero += 1) {
    if (numero >= 1 && numero <= total) {
      numeros.add(numero);
    }
  }
  return [...numeros].sort((a, b) => a - b);
}

async function list(req, res) {
  const validacao = validationResult(req);
  if (!validacao.isEmpty()) {
    return res.status(400).render('erro', {
      titulo: 'Pesquisa inválida',
      mensagem: validacao.array()[0].msg
    });
  }

  const filtros = matchedData(req, { locations: ['query'] });
  const pagina = filtros.pagina || 1;
  const [resultado, etiquetasDisponiveis] = await Promise.all([
    notas.listNotes({
      utilizadorId: req.session.utilizador.id,
      procura: filtros.q || '',
      etiqueta: filtros.etiqueta || '',
      pagina
    }),
    notas.listTags(req.session.utilizador.id)
  ]);

  const idCriado = req.cookies[COOKIE_NOTA_CRIADA];
  if (idCriado) {
    res.clearCookie(COOKIE_NOTA_CRIADA, { path: '/' });
  }

  if (pagina > resultado.paginas && resultado.total > 0) {
    return res.redirect(
      `/?${new URLSearchParams({
        q: filtros.q || '',
        etiqueta: filtros.etiqueta || '',
        pagina: String(resultado.paginas)
      })}`
    );
  }

  return res.render('lista', {
    titulo: 'As minhas notas',
    notas: resultado.notas,
    total: resultado.total,
    paginas: resultado.paginas,
    paginasVisiveis: paginasVisiveis(pagina, resultado.paginas),
    pagina,
    procura: filtros.q || '',
    etiqueta: filtros.etiqueta || '',
    etiquetasDisponiveis,
    notaCriadaId: typeof idCriado === 'string' && /^[1-9]\d{0,18}$/.test(idCriado)
      ? idCriado
      : null,
    csrfToken: req.csrfToken()
  });
}

function newForm(req, res) {
  return res.render('formulario', {
    titulo: 'Nova nota',
    nota: { titulo: '', conteudo: '', etiquetas: [], fixada: false },
    erros: [],
    csrfToken: req.csrfToken()
  });
}

async function show(req, res, next) {
  const validacao = validationResult(req);
  if (!validacao.isEmpty()) {
    return res.status(400).render('erro', {
      titulo: 'Identificador inválido',
      mensagem: validacao.array()[0].msg
    });
  }

  const nota = await notas.getNote(req.params.id, req.session.utilizador.id);
  if (!nota) {
    return next(criarErroNaoEncontrado());
  }

  return res.render('detalhe', {
    titulo: nota.titulo,
    nota,
    csrfToken: req.csrfToken()
  });
}

async function create(req, res) {
  const dados = renderFormData(req);
  if (dados.erros.length) {
    return res.status(422).render('formulario', {
      titulo: 'Nova nota',
      ...dados
    });
  }

  const nota = await notas.createNote(
    matchedData(req, { locations: ['body'] }),
    req.session.utilizador.id
  );
  res.cookie(COOKIE_NOTA_CRIADA, String(nota.id), {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    maxAge: 60 * 1000,
    path: '/'
  });
  return res.redirect(303, '/');
}

async function editForm(req, res, next) {
  if (!validationResult(req).isEmpty()) {
    return res.status(400).render('erro', {
      titulo: 'Identificador inválido',
      mensagem: 'O identificador da nota é inválido.'
    });
  }

  const nota = await notas.getNote(req.params.id, req.session.utilizador.id);
  if (!nota) {
    return next(criarErroNaoEncontrado());
  }

  return res.render('formulario', {
    titulo: 'Editar nota',
    nota,
    erros: [],
    csrfToken: req.csrfToken()
  });
}

async function update(req, res, next) {
  const notaExistente = await notas.getNote(req.params.id, req.session.utilizador.id);
  if (!notaExistente) {
    return next(criarErroNaoEncontrado());
  }

  const dadosForm = renderFormData(req);
  if (dadosForm.erros.length) {
    return res.status(422).render('formulario', {
      titulo: 'Editar nota',
      ...dadosForm,
      nota: { ...dadosForm.nota, id: req.params.id }
    });
  }

  const nota = await notas.updateNote(
    req.params.id,
    matchedData(req, { locations: ['body'] }),
    req.session.utilizador.id
  );
  if (!nota) return next(criarErroNaoEncontrado());
  return res.redirect(`/notas/${nota.id}`);
}

async function remove(req, res, next) {
  if (!validationResult(req).isEmpty()) {
    return res.status(400).render('erro', {
      titulo: 'Identificador inválido',
      mensagem: 'O identificador da nota é inválido.'
    });
  }

  if (!(await notas.deleteNote(req.params.id, req.session.utilizador.id))) {
    return next(criarErroNaoEncontrado());
  }
  return res.redirect('/');
}

async function togglePinned(req, res, next) {
  if (!validationResult(req).isEmpty()) {
    return res.status(400).render('erro', {
      titulo: 'Identificador inválido',
      mensagem: 'O identificador da nota é inválido.'
    });
  }

  const nota = await notas.getNote(req.params.id, req.session.utilizador.id);
  if (!nota) {
    return next(criarErroNaoEncontrado());
  }

  const atualizada = await notas.setPinned(req.params.id, !nota.fixada, req.session.utilizador.id);
  if (!atualizada) return next(criarErroNaoEncontrado());
  return res.redirect(req.get('referer')?.startsWith(req.protocol + '://' + req.get('host'))
    ? req.get('referer')
    : '/');
}

module.exports = { create, editForm, list, newForm, remove, show, togglePinned, update };
