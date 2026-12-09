function asyncHandler(controlador) {
  return function wrappedAsyncHandler(req, res, next) {
    Promise.resolve(controlador(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
