const { Pool } = require('pg');
const config = require('./config');

let schemaReady = false;
let migrationInProgress = null;

const pool = config.hasDatabaseConfig
  ? new Pool({
      ...config.database,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    })
  : null;

if (pool) {
  pool.on('error', (erro) => {
    // Uma ligação inativa pode cair; o pool cria outra ligação no próximo pedido.
    console.error('[bd] Erro numa ligação inativa:', erro.message);
  });
}

const schemaSql = `
  CREATE TABLE IF NOT EXISTS utilizadores (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    palavra_passe_hash TEXT NOT NULL,
    criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  CREATE TABLE IF NOT EXISTS notas (
    id BIGSERIAL PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL,
    conteudo TEXT NOT NULL,
    etiquetas TEXT[] NOT NULL DEFAULT '{}',
    fixada BOOLEAN NOT NULL DEFAULT FALSE,
    criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

  ALTER TABLE notas
    ADD COLUMN IF NOT EXISTS utilizador_id BIGINT REFERENCES utilizadores(id);

  CREATE TABLE IF NOT EXISTS sessoes (
    sid VARCHAR NOT NULL PRIMARY KEY,
    sess JSON NOT NULL,
    expire TIMESTAMPTZ NOT NULL
  );

  CREATE INDEX IF NOT EXISTS sessoes_expire_idx ON sessoes (expire);
`;

async function query(texto, parametros = []) {
  if (!pool) {
    const erro = new Error('A base de dados não está configurada.');
    erro.code = 'BD_NAO_CONFIGURADA';
    throw erro;
  }

  return pool.query(texto, parametros);
}

async function transaction(operacao) {
  if (!pool) {
    const erro = new Error('A base de dados não está configurada.');
    erro.code = 'BD_NAO_CONFIGURADA';
    throw erro;
  }
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await operacao(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (erro) {
    try {
      await cliente.query('ROLLBACK');
    } catch (erroRollback) {
      console.error('[bd] Falha ao reverter transação:', erroRollback.message);
    }
    throw erro;
  } finally {
    cliente.release();
  }
}

async function migrar(cliente) {
  await cliente.query(schemaSql);
}

async function initializeDatabase() {
  if (schemaReady) {
    return true;
  }

  if (migrationInProgress) {
    return migrationInProgress;
  }

  migrationInProgress = (async () => {
    await migrar({ query });
    schemaReady = true;
    console.log('[bd] Tabelas de notas, utilizadores e sessões disponíveis.');
    return true;
  })()
    .catch((erro) => {
      console.error('[bd] Não foi possível preparar a base de dados:', erro.message);
      return false;
    })
    .finally(() => {
      migrationInProgress = null;
    });

  return migrationInProgress;
}

async function checkDatabase() {
  try {
    await query('SELECT 1');
    return true;
  } catch (erro) {
    console.error('[bd] Verificação falhou:', erro.message);
    return false;
  }
}

async function closeDatabase() {
  if (pool) {
    await pool.end();
  }
}

module.exports = {
  checkDatabase,
  closeDatabase,
  initializeDatabase,
  migrar,
  pool,
  query,
  transaction
};
