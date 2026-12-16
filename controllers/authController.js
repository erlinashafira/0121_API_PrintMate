const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { User } = require('../models');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAMA_REGEX = /^[a-zA-Z\s.'-]+$/;
const HAS_LETTER_REGEX = /[a-zA-Z]/;

const cleanSpaces = (str) => (str || '').trim().replace(/\s+/g, ' ');

const register = async (req, res) => {
  try {
    const nama = cleanSpaces(req.body.nama);
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';

    if (!nama || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Nama, email, dan kata sandi wajib diisi.',
      });
    }

    if (nama.length < 2 || nama.length > 100 || !NAMA_REGEX.test(nama) || !HAS_LETTER_REGEX.test(nama)) {
      return res.status(400).json({
        success: false,
        message: 'Nama pengelola minimal 2 huruf dan tidak boleh mengandung angka atau simbol.',
      });
    }

    if (email.length > 100 || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Format email tidak valid atau melebihi 100 karakter.',
      });
    }

    if (password.length < 8 || password.length > 64 || /\s/.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi wajib 8–64 karakter dan tidak boleh mengandung spasi.',
      });
    }

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(409).json({
        success: false,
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
      success: true,
      message: 'Registrasi berhasil. Silakan login.',
      data: {
        id_user: newUser.id_user,
        nama: newUser.nama,
        email: newUser.email,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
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
        success: false,
        message: 'Email dan kata sandi wajib diisi.',
      });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Format email tidak valid.',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Kata sandi minimal 8 karakter.',
      });
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Email atau kata sandi salah.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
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
      success: true,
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
      success: false,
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
        success: false,
        message: 'Refresh Token wajib disertakan.',
      });
    }

    const user = await User.findOne({ where: { refresh_token: refreshToken } });
    if (!user) {
      return res.status(403).json({
        success: false,
        message: 'Refresh Token tidak valid atau sesi sudah berakhir.',
      });
    }

    jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET, (err, decoded) => {
      if (err || decoded.id_user !== user.id_user) {
        return res.status(403).json({
          success: false,
          message: 'Refresh Token kedaluwarsa atau tidak valid.',
        });
      }

      const newAccessToken = jwt.sign(
        { id_user: user.id_user, email: user.email },
        process.env.ACCESS_TOKEN_SECRET,
        { expiresIn: '15m' }
      );

      return res.status(200).json({
        success: true,
        message: 'Access Token berhasil diperbarui.',
        data: { accessToken: newAccessToken },
      });
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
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
      success: true,
      message: 'Logout berhasil.',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Terjadi kesalahan pada server.',
      error: error.message,
    });
  }
};

module.exports = { register, login, refresh, logout };
