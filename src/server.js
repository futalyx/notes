const http = require('node:http');
const app = require('./app');
const config = require('./config');
const { closeDatabase, initializeDatabase } = require('./db');

const server = http.createServer(app);
let aEncerrar = false;

server.listen(config.port, () => {
  console.log(
    `[arranque] Gestão de Notas disponível na porta ${config.port} (${
      config.isProduction ? 'produção' : 'desenvolvimento'
    }).`
  );
});

initializeDatabase();

const migrationRetry = setInterval(async () => {
  await initializeDatabase();
}, 30000);
migrationRetry.unref();

async function encerrar(sinal) {
  if (aEncerrar) {
    return;
  }
  aEncerrar = true;
  console.log(`[arranque] Sinal ${sinal} recebido; a encerrar de forma ordenada.`);
  clearInterval(migrationRetry);

  server.close(async () => {
    try {
      await closeDatabase();
      console.log('[arranque] Servidor encerrado.');
      process.exit(0);
    } catch (erro) {
      console.error('[arranque] Falha ao fechar a base de dados:', erro.message);
      process.exit(1);
    }
  });

  setTimeout(() => {
    console.error('[arranque] Encerramento excedeu o tempo limite.');
    process.exit(1);
  }, 10000).unref();
}

server.on('error', (erro) => {
  console.error('[arranque] O servidor não conseguiu arrancar:', erro);
});

process.on('SIGTERM', () => encerrar('SIGTERM'));
process.on('SIGINT', () => encerrar('SIGINT'));
