const test = require('node:test');
const assert = require('node:assert/strict');
const { validationResult } = require('express-validator');
const { noteBodyRules } = require('../src/validators/notas');

async function validar(body) {
  const req = { body };
  for (const regra of noteBodyRules) {
    await regra.run(req);
  }
  return { erros: validationResult(req), req };
}

test('normaliza etiquetas e o estado fixado', async () => {
  const { erros, req } = await validar({
    titulo: '  Nota de teste  ',
    conteudo: '  Conteúdo  ',
    etiquetas: 'trabalho, pessoal, trabalho',
    fixada: 'on'
  });

  assert.equal(erros.isEmpty(), true);
  assert.equal(req.body.titulo, 'Nota de teste');
  assert.equal(req.body.conteudo, 'Conteúdo');
  assert.deepEqual(req.body.etiquetas, ['trabalho', 'pessoal']);
  assert.equal(req.body.fixada, true);
});

test('aplica os limites de título e conteúdo', async () => {
  const { erros } = await validar({
    titulo: 'a'.repeat(201),
    conteudo: 'b'.repeat(10001)
  });
  const campos = erros.array().map((erro) => erro.path);

  assert.equal(campos.includes('titulo'), true);
  assert.equal(campos.includes('conteudo'), true);
});

test('recusa booleanos inválidos e demasiadas etiquetas', async () => {
  const { erros } = await validar({
    titulo: 'Nota',
    conteudo: 'Conteúdo',
    etiquetas: 'a,b,c,d,e,f,g,h,i,j,k',
    fixada: 'talvez'
  });
  const campos = erros.array().map((erro) => erro.path);

  assert.equal(campos.includes('etiquetas'), true);
  assert.equal(campos.includes('fixada'), true);
});
