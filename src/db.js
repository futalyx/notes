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
  CREATE TABLE IF NOT EXISTS notas (
    id BIGSERIAL PRIMARY KEY,
    titulo VARCHAR(200) NOT NULL,
    conteudo TEXT NOT NULL,
    etiquetas TEXT[] NOT NULL DEFAULT '{}',
    fixada BOOLEAN NOT NULL DEFAULT FALSE,
    criada_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    atualizada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
`;

async function query(texto, parametros = []) {
  if (!pool) {
    const erro = new Error('A base de dados não está configurada.');
    erro.code = 'BD_NAO_CONFIGURADA';
    throw erro;
  }

  return pool.query(texto, parametros);
}

async function initializeDatabase() {
  if (schemaReady) {
    return true;
  }

  if (migrationInProgress) {
    return migrationInProgress;
  }

  migrationInProgress = (async () => {
    await query(schemaSql);
    schemaReady = true;
    console.log('[bd] Tabela "notas" disponível.');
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
  query
};
