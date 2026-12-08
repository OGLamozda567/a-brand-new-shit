# Note untuk Google AI Studio - Redesign UI Browser Supervisor

## Konteks aplikasi
Browser Supervisor: dashboard web untuk mengelola beberapa slot browser headless
(Chromium) yang dipakai bot untuk menjalankan skenario di situs pihak ketiga.
Dashboard menampilkan daftar slot, daftar run, detail run terpilih, screenshot,
dan tombol aksi (click, handoff, abort). Bahasa UI: Inggris (label tombol
sudah ada yang berbahasa Inggris, pertahankan).

## Stack
- React 19 + TypeScript
- Vite 8
- Tailwind CSS 4 (via plugin @tailwindcss/vite)
- Tanpa library UI tambahan, tanpa router

## File yang boleh diubah
- App.tsx  -> komponen utama, semua tata letak ada di sini
- index.css -> styling global kecil
- main.tsx  -> entry point (hampir tidak perlu disentuh)
- Boleh memecah App.tsx menjadi beberapa komponen baru di dalam folder components/
  (kosong saat ini), selama tetap di-import dari App.tsx.

## File yang JANGAN diubah
- lib/api.ts -> kontrak UI ke backend. Nama fungsi dan signature harus tetap:
  (lihat file api.ts: listSlots, createSlot, deleteSlot, wipeSlot, preflight,
  proxyDiagnose, walletSignTest, listRuns, getRun, createRun, handoff, abort,
  screenshot, click, overview, dsb. - gunakan yang benar-benar ada di file)
- Semua file di folder core/ dan server.ts -> backend. Bukan bagian tugas ini.

## Aturan desain yang diinginkan pemilik
- Tata letak sekarang dinilai "berantakan dan membingungkan". Tujuannya: rapi,
  jelas prioritasnya, mudah dipakai.
- Run yang sedang aktif (status running / challenge_required) harus paling
  terlihat, misalnya di paling atas atau di panel yang ditonjolkan.
- Kelompokkan aksi yang berkaitan: melihat (screenshot) vs aksi (click, handoff,
  abort) - jangan campur berantakan.
- Kurangi teks yang tidak penting, gunakan label pendek yang jelas.
- Tetap tampil baik di layar desktop lebar dan tetap bisa dipakai dari HP
  (responsive).
- Tema gelap konsisten, kontras teks cukup.
- Jangan menambah fitur baru yang membutuhkan endpoint backend baru - hanya
  ubah tampilan memakai data yang sudah tersedia.

## Batasan teknis
- Tidak boleh menambah dependency baru.
- Semua state tetap di App.tsx atau komponen turunan (React hooks biasa).
- Jangan mengubah nama field yang dikirim ke api.* (misal slotId, targetUrl).
- Polling data memakai fungsi yang sudah ada (jangan mengganti interval dari
  api.ts kalau diatur di sana).

## Output yang diharapkan
- App.tsx lengkap (siap tempel-ganti), plus file komponen baru bila memecah.
- index.css bila ada perubahan styling global.
- Ringkasan singkat: apa yang diubah dan di mana.
