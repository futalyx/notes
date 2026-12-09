const test = require('node:test');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const db = require('../src/db');
const notas = require('../src/services/notas');
const utilizadores = require('../src/services/utilizadores');

test('migra notas antigas para o primeiro utilizador e isola todos os acessos', async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec(`
    CREATE TABLE notas (
      id BIGSERIAL PRIMARY KEY,
      titulo VARCHAR(200) NOT NULL,
      conteudo TEXT NOT NULL,
      etiquetas TEXT[] NOT NULL DEFAULT '{}',
      fixada BOOLEAN NOT NULL DEFAULT FALSE,
      criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      atualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    INSERT INTO notas (titulo, conteudo, etiquetas)
    VALUES ('Nota antiga', 'Conteúdo anterior', ARRAY['antiga']);
  `);
  await db.migrar({ query: (sql) => pg.exec(sql) });
  await db.migrar({ query: (sql) => pg.exec(sql) });

  const cliente = {
    async query(sql, params = []) {
      const resultado = await pg.query(sql, params);
      return { rows: resultado.rows, rowCount: resultado.affectedRows };
    }
  };
  t.mock.method(db, 'query', (sql, params) => cliente.query(sql, params));
  t.mock.method(db, 'transaction', async (operacao) => {
    await pg.exec('BEGIN');
    try {
      const resultado = await operacao(cliente);
      await pg.exec('COMMIT');
      return resultado;
    } catch (erro) {
      await pg.exec('ROLLBACK');
      throw erro;
    }
  });

  const primeiro = await utilizadores.registar('primeiro@example.com', 'palavra-passe-segura-1');
  const segundo = await utilizadores.registar('segundo@example.com', 'palavra-passe-segura-2');
  await assert.rejects(
    utilizadores.registar('primeiro@example.com', 'palavra-passe-segura-3'),
    { code: '23505' }
  );
  assert.ok(await utilizadores.autenticar('primeiro@example.com', 'palavra-passe-segura-1'));
  assert.equal(await utilizadores.autenticar('primeiro@example.com', 'incorreta'), null);
  assert.equal(await utilizadores.autenticar('naoexiste@example.com', 'incorreta'), null);
  const hash = await pg.query('SELECT palavra_passe_hash FROM utilizadores WHERE id = $1', [primeiro.id]);
  assert.notEqual(hash.rows[0].palavra_passe_hash, 'palavra-passe-segura-1');
  const listaPrimeiro = await notas.listNotes({ utilizadorId: primeiro.id });
  const listaSegundo = await notas.listNotes({ utilizadorId: segundo.id });
  assert.equal(listaPrimeiro.total, 1);
  assert.equal(listaSegundo.total, 0);
  const antiga = listaPrimeiro.notas[0];
  assert.equal(antiga.titulo, 'Nota antiga');
  assert.deepEqual(await notas.listTags(primeiro.id), ['antiga']);
  assert.deepEqual(await notas.listTags(segundo.id), []);
  assert.equal(await notas.getNote(antiga.id, segundo.id), null);
  assert.equal(await notas.updateNote(antiga.id, {
    titulo: 'Outro', conteudo: 'Outro', etiquetas: [], fixada: false
  }, segundo.id), null);
  assert.equal(await notas.setPinned(antiga.id, true, segundo.id), null);
  assert.equal(await notas.deleteNote(antiga.id, segundo.id), false);
  assert.ok(await notas.getNote(antiga.id, primeiro.id));
  const nova = await notas.createNote({
    titulo: 'Nota privada', conteudo: 'Conteúdo', etiquetas: ['privada'], fixada: true
  }, segundo.id);
  assert.equal(await notas.getNote(nova.id, primeiro.id), null);
  assert.equal((await notas.listNotes({ utilizadorId: segundo.id, procura: 'privada', etiqueta: 'privada' })).total, 1);
  assert.ok(await notas.updateNote(nova.id, {
    titulo: 'Atualizada', conteudo: 'Conteúdo', etiquetas: [], fixada: false
  }, segundo.id));
  assert.equal(await notas.deleteNote(nova.id, segundo.id), true);
});
