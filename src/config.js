const path = require('node:path');
const crypto = require('node:crypto');

if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}

const isProduction = process.env.NODE_ENV === 'production';
const port = Number.parseInt(process.env.PORT || '3000', 10);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('A variável PORT tem de ser um número entre 1 e 65535.');
}

const database = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.DB_HOST,
      port: Number.parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD
    };

const hasDatabaseConfig = process.env.DATABASE_URL
  ? true
  : Boolean(
      process.env.DB_HOST &&
        process.env.DB_NAME &&
        process.env.DB_USER &&
        process.env.DB_PASSWORD
    );

if (isProduction && (!process.env.CSRF_SECRET || process.env.CSRF_SECRET.length < 32)) {
  throw new Error(
    'Em produção, CSRF_SECRET é obrigatório e deve ter pelo menos 32 caracteres.'
  );
}

if (isProduction && (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)) {
  throw new Error(
    'Em produção, SESSION_SECRET é obrigatório e deve ter pelo menos 32 caracteres.'
  );
}

module.exports = {
  database,
  hasDatabaseConfig,
  isProduction,
  port,
  csrfSecret:
    process.env.CSRF_SECRET ||
    crypto.randomBytes(32).toString('hex'),
  sessionSecret:
    process.env.SESSION_SECRET ||
    crypto.randomBytes(32).toString('hex'),
  viewsPath: path.join(__dirname, 'views'),
  publicPath: path.join(__dirname, '..', 'public')
};
