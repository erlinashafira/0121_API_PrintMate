const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const register = async (req, res) => {
  try {
    const nama = (req.body.nama || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';

    if (!nama || !email || !password) {
      return res.status(400).json({
        status: false,
        message: 'Nama, email, dan kata sandi wajib diisi.',
      });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        status: false,
        message: 'Format email tidak valid.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        status: false,
        message: 'Kata sandi minimal 8 karakter.',
      });
    }

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(409).json({
        status: false,
        message: 'Email sudah digunakan.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      nama,
      email,
      password: hashedPassword,
    });

    return res.status(201).json({
      status: true,
      message: 'Registrasi berhasil. Silakan login.',
      data: {
        id_user: newUser.id_user,
        nama: newUser.nama,
        email: newUser.email,
      },
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: 'Terjadi kesalahan pada server.',
      error: error.message,
    });
  }
};

const login = async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';

    if (!email || !password) {
      return res.status(400).json({
        status: false,
        message: 'Email dan kata sandi wajib diisi.',
      });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        status: false,
        message: 'Format email tidak valid.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        status: false,
        message: 'Kata sandi minimal 8 karakter.',
      });
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(401).json({
        status: false,
        message: 'Email atau kata sandi salah.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        status: false,
        message: 'Email atau kata sandi salah.',
      });
    }

    const payload = { id_user: user.id_user, email: user.email };
    const accessToken = jwt.sign(payload, process.env.ACCESS_TOKEN_SECRET, {
      expiresIn: '15m',
    });
    const refreshToken = jwt.sign(payload, process.env.REFRESH_TOKEN_SECRET, {
      expiresIn: '7d',
    });

    await User.update(
      { refresh_token: refreshToken },
      { where: { id_user: user.id_user } }
    );

    return res.status(200).json({
      status: true,
      message: 'Login berhasil.',
      data: {
        accessToken,
        refreshToken,
        user: {
          id_user: user.id_user,
          nama: user.nama,
          email: user.email,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: 'Terjadi kesalahan pada server.',
      error: error.message,
    });
  }
};

const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(401).json({
        status: false,
        message: 'Refresh Token wajib disertakan.',
      });
    }

    const user = await User.findOne({ where: { refresh_token: refreshToken } });
    if (!user) {
      return res.status(403).json({
        status: false,
        message: 'Refresh Token tidak valid atau sesi sudah berakhir.',
      });
    }

    jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET, (err, decoded) => {
      if (err || decoded.id_user !== user.id_user) {
        return res.status(403).json({
          status: false,
          message: 'Refresh Token kedaluwarsa atau tidak valid.',
        });
      }

      const newAccessToken = jwt.sign(
        { id_user: user.id_user, email: user.email },
        process.env.ACCESS_TOKEN_SECRET,
        { expiresIn: '15m' }
      );

      return res.status(200).json({
        status: true,
        message: 'Access Token berhasil diperbarui.',
        data: { accessToken: newAccessToken },
      });
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: 'Terjadi kesalahan pada server.',
      error: error.message,
    });
  }
};

const logout = async (req, res) => {
  try {
    await User.update(
      { refresh_token: null },
      { where: { id_user: req.user.id_user } }
    );

    return res.status(200).json({
      status: true,
      message: 'Logout berhasil.',
    });
  } catch (error) {
    return res.status(500).json({
      status: false,
      message: 'Terjadi kesalahan pada server.',
      error: error.message,
    });
  }
};

module.exports = { register, login, refresh, logout };