// Error Handler
const ErrorNotFoundHandler = (request, response, next) => {
  const error = new Error(`Not Found - ${request.originalUrl}`);
  response.status(404);
  next(error);
};

const ErrorServerHandler = (error, _request, response, _next) => {
  const statusCode = response.statusCode === 200 ? 500 : response.statusCode;
  response.status(statusCode).json({
    message: error.message,
  });
  console.log(error.message);
};

module.exports = { ErrorServerHandler, ErrorNotFoundHandler };