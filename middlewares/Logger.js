const Logger = (request, response, next) => {
  response.on("finish", () => {
    console.log(
      ` METHOD: ${request.method} 
 HTTP : ${request.protocol}://${request.get("host")} 
 URL : ${request.originalUrl}
 STATUS : ${response.statusCode}
 MESSAGE : ${response.statusMessage}
 ////////////////////////////////////
 // END`,
    );
  });
  next();
};
module.exports = Logger;
