const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const PgStore = require('connect-pg-simple')(session);
const config = require('./config');
const db = require('./db');
const csrfProtection = require('./middleware/csrf');
const { exigirAutenticacao } = require('./middleware/autenticacao');
const { errorHandler, notFound } = require('./middleware/errors');
const apiRoutes = require('./routes/api');
const authRoutes = require('./routes/autenticacao');
const healthRoutes = require('./routes/health');
const webRoutes = require('./routes/web');

function criarApp(opcoes = {}) {
  const app = express();

  if (config.isProduction) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.set('view engine', 'ejs');
  app.set('views', config.viewsPath);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          imgSrc: ["'self'", 'data:'],
          objectSrc: ["'none'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          upgradeInsecureRequests: config.isProduction ? [] : null
        }
      }
    })
  );
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));
  app.use(cookieParser());
  app.use(express.static(config.publicPath, { maxAge: config.isProduction ? '1d' : 0 }));
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { erro: 'Demasiados pedidos. Tente novamente mais tarde.' }
  });

  const formLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => req.method === 'GET'
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 15,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => req.method !== 'POST',
    message: 'Demasiadas tentativas. Tente novamente mais tarde.'
  });

  app.use((req, res, next) => {
    const inicio = process.hrtime.bigint();
    res.on('finish', () => {
      const duracaoMs = Number(process.hrtime.bigint() - inicio) / 1e6;
      console.log(
        `[pedido] ${req.method} ${req.originalUrl} ${res.statusCode} ${duracaoMs.toFixed(
          1
        )}ms`
      );
    });
    next();
  });

  app.use('/health', healthRoutes);
  class LojaIndisponivel extends session.Store {
    get(id, callback) {
      callback(new Error('A base de dados de sessões não está configurada.'));
    }
    set(id, dados, callback) {
      callback(new Error('A base de dados de sessões não está configurada.'));
    }
    destroy(id, callback) {
      callback(new Error('A base de dados de sessões não está configurada.'));
    }
  }
  const store = opcoes.sessionStore || (db.pool
    ? new PgStore({ pool: db.pool, tableName: 'sessoes' })
    : new LojaIndisponivel());

  app.use(session({
    name: 'notas_sessao',
    secret: config.sessionSecret,
    store,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.isProduction,
      maxAge: 7 * 24 * 60 * 60 * 1000
    }
  }));
  app.use((req, res, next) => {
    res.locals.utilizador = req.session.utilizador || null;
    next();
  });
  app.use('/api', apiLimiter, exigirAutenticacao, csrfProtection, apiRoutes);
  app.use('/', formLimiter, csrfProtection);
  app.use(['/entrar', '/registar'], authLimiter);
  app.use('/', authRoutes);
  app.use('/', exigirAutenticacao, webRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

const app = criarApp();
app.criarApp = criarApp;
module.exports = app;
