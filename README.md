# Math Rush

Game matematika dengan mode solo 30/60 detik, duel dua pemain, dan leaderboard.

## Menjalankan secara lokal

Gunakan Node.js 22.13 atau lebih baru. Node.js 24 disarankan.

```sh
npm start
```

Buka http://127.0.0.1:3000. Server membuat database SQLite di
`data/math-rush.sqlite` jika konfigurasi Supabase kosong. Jika URL dan key
sudah diisi, leaderboard memakai Supabase, termasuk saat dibuka secara lokal.
Tidak diperlukan
instalasi paket. Jangan membuka `index.html` langsung atau memakai Live Server
untuk mode SQLite karena keduanya tidak menjalankan API.

```sh
npm test
```

## Leaderboard bersama untuk GitHub Pages

GitHub Pages hanya menyajikan file statis. Untuk leaderboard bersama, buat
proyek Supabase baru, lalu jalankan `supabase/schema.sql` di SQL Editor.
Isi URL proyek dan **publishable key** (atau legacy **anon key**) di
`supabase-config.js`. Jangan masukkan password database atau service role key.
Setelah konfigurasi, unggah file situs ke GitHub Pages. SQLite lokal dan
Supabase menyimpan data secara terpisah.

Skema membatasi akses tabel ke pembacaan publik dan mengizinkan pengiriman
melalui fungsi `submit_score` yang memvalidasi input. Skor masih berasal dari
klien, sehingga validasi ini belum mencegah pemain memalsukan skor. Untuk
kompetisi dengan hadiah, tambahkan verifikasi permainan di server dan
pembatasan permintaan di layanan cloud.

## Struktur

- `server.js` dan `schema.sql` menyediakan API dan database lokal.
- `leaderboard-api.js` memilih API lokal atau Supabase.
- `supabase/schema.sql` menyiapkan tabel, indeks, kebijakan baca, dan fungsi simpan.
- `data/` diabaikan Git agar skor lokal tidak ikut terunggah.
