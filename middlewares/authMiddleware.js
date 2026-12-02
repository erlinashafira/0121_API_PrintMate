const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.split(' ')[1]
    : null;

  if (!token) {
    return res.status(401).json({
      status: false,
      message: 'Akses ditolak. Token tidak ditemukan.',
    });
  }

  jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, decoded) => {
    if (err) {
      const message =
        err.name === 'TokenExpiredError'
          ? 'Access Token kedaluwarsa.'
          : 'Token tidak valid.';
      return res.status(401).json({ status: false, message });
    }
    req.user = decoded;
    next();
  });
};

module.exports = { verifyToken };