const sendResponse = (res, statusCode, data = null, message = "Success") => {
  return res.status(statusCode).json({
    success: statusCode < 400,
    statusCode,
    message,
    data,
  });
};

module.exports = { sendResponse };