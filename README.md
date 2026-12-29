# PrintMate API
> Layanan Backend REST API untuk aplikasi Android PrintMate (Manajemen Pesanan Percetakan Merchandise).

Backend ini menyediakan layanan REST API berformat JSON dengan autentikasi **JWT (Access Token & Refresh Token)** serta penyimpanan data relasional menggunakan **MySQL**.

## Status Fitur API
- Autentikasi (JWT & Refresh Token): Selesai
- Kategori: Selesai
- Bahan Baku: Selesai
- Produk: Selesai
- Pelanggan: Selesai
- Pesanan: Selesai

## Progress Mingguan

**Minggu 2  (26 november 2026)** 
- Inisialisasi repository backend REST API PrintMate
- Penyusunan rancangan awal modul endpoint dan README

**Minggu 3 (2 Desember 2026)**
- Inisialisasi proyek Express, konfigurasi .env, dan koneksi ke database MySQL
- Pembuatan model dan relasi antar tabel
- Implementasi middleware beserta validasinya
- Pengujian API di postman

**Minggu 4 (12 Desember 2026)**
- Mengimplementasikan controller dan endpoint CRUDS modul Kategori
- Menambahkan validasi hapus kategori yang masih terhubung dengan produk

**Minggu 5 (16 Desember 2026)**
- Menyempurnakan validasi input pada modul Autentikasi dan Kategori serta relasi model
- Mengimplementasikan controller dan endpoint CRUD modul Bahan Baku 
- Mengimplementasikan controller dan endpoint CRUD modul Produk
- Mendaftarkan rute API Bahan Baku dan Produk pada index.js

**Minggu 6 (23-29 Desember 2026)**
- Mengimplementasikan controller dan routes API modul Pelanggan
- Mengimplementasikan controller dan routes API modul Pesanan
- Mendaftarkan rute API modul Pelanggan dan Pesanan pada
- Menyelaraskan validasi nomor HP, spasi ganda, dan cek relasi
- Menambahkan `.env.example` serta catatan skenario uji API
