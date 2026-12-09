const { matchedData, validationResult } = require('express-validator');
const notas = require('../services/notas');

function responderValidacao(req, res) {
  const erros = validationResult(req);
  if (erros.isEmpty()) {
    return false;
  }

  res.status(422).json({
    erro: 'Dados inválidos.',
    detalhes: erros.array().map(({ path, msg }) => ({ campo: path, mensagem: msg }))
  });
  return true;
}

async function list(req, res) {
  if (responderValidacao(req, res)) {
    return;
  }

  const filtros = matchedData(req, { locations: ['query'] });
  const pagina = filtros.pagina || 1;
  const resultado = await notas.listNotes({
    utilizadorId: req.session.utilizador.id,
    procura: filtros.q || '',
    etiqueta: filtros.etiqueta || '',
    pagina
  });

  return res.json({
    notas: resultado.notas,
    paginacao: {
      pagina,
      por_pagina: 10,
      total: resultado.total,
      paginas: resultado.paginas
    }
  });
}

async function show(req, res) {
  if (responderValidacao(req, res)) {
    return;
  }

  const nota = await notas.getNote(req.params.id, req.session.utilizador.id);
  if (!nota) {
    return res.status(404).json({ erro: 'A nota não existe.' });
  }
  return res.json(nota);
}

async function create(req, res) {
  if (responderValidacao(req, res)) {
    return;
  }

  const nota = await notas.createNote(
    matchedData(req, { locations: ['body'] }),
    req.session.utilizador.id
  );
  return res.status(201).location(`/api/notas/${nota.id}`).json(nota);
}

async function update(req, res) {
  if (responderValidacao(req, res)) {
    return;
  }

  const nota = await notas.updateNote(
    req.params.id,
    matchedData(req, { locations: ['body'] }),
    req.session.utilizador.id
  );
  if (!nota) {
    return res.status(404).json({ erro: 'A nota não existe.' });
  }
  return res.json(nota);
}

async function remove(req, res) {
  if (responderValidacao(req, res)) {
    return;
  }

  if (!(await notas.deleteNote(req.params.id, req.session.utilizador.id))) {
    return res.status(404).json({ erro: 'A nota não existe.' });
  }
  return res.status(204).end();
}

module.exports = { create, list, remove, show, update };
