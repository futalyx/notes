const crypto = require('node:crypto');
const { promisify } = require('node:util');
const db = require('../db');

const scrypt = promisify(crypto.scrypt);
const HASH_FICTICIO = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

async function criarHash(palavraPasse) {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = await scrypt(palavraPasse, sal, 64);
  return `${sal}:${hash.toString('hex')}`;
}

async function verificarHash(palavraPasse, hashGuardado) {
  const partes = hashGuardado.split(':');
  if (partes.length !== 2 || !/^[a-f0-9]{32}$/.test(partes[0]) ||
      !/^[a-f0-9]{128}$/.test(partes[1])) {
    throw new Error('O hash da palavra-passe guardado é inválido.');
  }
  const esperado = Buffer.from(partes[1], 'hex');
  const calculado = await scrypt(palavraPasse, partes[0], esperado.length);
  return crypto.timingSafeEqual(calculado, esperado);
}

async function registar(email, palavraPasse) {
  const hash = await criarHash(palavraPasse);
  return db.transaction(async (cliente) => {
    // O bloqueio garante que apenas o primeiro registo recebe as notas antigas.
    await cliente.query('SELECT pg_advisory_xact_lock($1)', [73810621]);
    const contagem = await cliente.query('SELECT COUNT(*)::int AS total FROM utilizadores');
    const resultado = await cliente.query(
      'INSERT INTO utilizadores (email, palavra_passe_hash) VALUES ($1, $2) RETURNING id, email',
      [email, hash]
    );
    const utilizador = resultado.rows[0];
    if (contagem.rows[0].total === 0) {
      await cliente.query(
        'UPDATE notas SET utilizador_id = $1 WHERE utilizador_id IS NULL',
        [utilizador.id]
      );
    }
    return utilizador;
  });
}

async function autenticar(email, palavraPasse) {
  const resultado = await db.query(
    'SELECT id, email, palavra_passe_hash FROM utilizadores WHERE email = $1',
    [email]
  );
  const utilizador = resultado.rows[0];
  const valida = await verificarHash(palavraPasse, utilizador ? utilizador.palavra_passe_hash : HASH_FICTICIO);
  return utilizador && valida ? { id: utilizador.id, email: utilizador.email } : null;
}

module.exports = { autenticar, criarHash, registar, verificarHash };
