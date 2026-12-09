const express = require('express');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const cookieParser = require('cookie-parser');
const config = require('./config');
const csrfProtection = require('./middleware/csrf');
const { errorHandler, notFound } = require('./middleware/errors');
const apiRoutes = require('./routes/api');
const healthRoutes = require('./routes/health');
const webRoutes = require('./routes/web');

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

app.use('/api', apiLimiter, apiRoutes);
app.use('/health', healthRoutes);
app.use('/', formLimiter, csrfProtection, webRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
