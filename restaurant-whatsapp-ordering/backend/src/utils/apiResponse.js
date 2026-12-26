class ApiResponse {
  static success(res, message = 'Success', data = {}, statusCode = 200) {
    return res.status(statusCode).json({
      status: 'success',
      message,
      data
    });
  }

  static created(res, message = 'Resource created successfully', data = {}) {
    return res.status(201).json({
      status: 'success',
      message,
      data
    });
  }
}

module.exports = ApiResponse;