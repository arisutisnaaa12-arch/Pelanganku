
/* =========================================
   PELANGGANKU - APP.JS LENGKAP
   CHECKOUT + GPS + ONGKIR + ADMIN
========================================= */

const KEY_PRODUK = "pelangganku_produk";
const KEY_PESANAN = "pelangganku_pesanan";
const KEY_SETTING = "pelangganku_setting";
const KEY_PIN_ADMIN = "pelangganku_pin_admin";

// =========================================
// DATA DAN PENYIMPANAN
// =========================================

function ambilData(key, fallback) {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return data ?? fallback;
  } catch (e) {
    return fallback;
  }
}

let produkList = ambilData(KEY_PRODUK, []);
let daftarPesanan = ambilData(KEY_PESANAN, []);

if (!Array.isArray(produkList)) produkList = [];
if (!Array.isArray(daftarPesanan)) daftarPesanan = [];

let pengaturan = Object.assign({
  namaToko: "PelangganKu",
  whatsapp: "",
  lat: "",
  lng: "",
  tarif: 2000,
  minimum: 5000
}, ambilData(KEY_SETTING, {}));

let keranjang = [];
let lokasiPelanggan = null;
let fotoBaru = "";
let jarakTerakhir = null;
let ongkirTerakhir = null;
let adminLogin = false;

// Perbaiki data stok dan harga lama
produkList = produkList.map((p, i) => ({
  ...p,
  id: String(p.id || Date.now() + i),
  nama: String(p.nama || "Produk"),
  harga: Math.max(0, Number(p.harga) || 0),
  stok: Math.max(0, Math.floor(Number(p.stok) || 0))
}));

if (!localStorage.getItem(KEY_PIN_ADMIN)) {
  localStorage.setItem(KEY_PIN_ADMIN, "123456");
}

function simpanData() {
  try {
    localStorage.setItem(KEY_PRODUK, JSON.stringify(produkList));
    localStorage.setItem(KEY_PESANAN, JSON.stringify(daftarPesanan));
    localStorage.setItem(KEY_SETTING, JSON.stringify(pengaturan));
  } catch (e) {
    alert("Penyimpanan penuh. Coba gunakan foto produk yang lebih kecil.");
  }
}

function rupiah(angka) {
  return "Rp" + Number(angka || 0).toLocaleString("id-ID");
}

function aman(teks) {
  return String(teks ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function elemen(id) {
  return document.getElementById(id);
}

function wajibAdmin() {
  if (!adminLogin) {
    alert("Silakan login Admin terlebih dahulu!");
    return false;
  }
  return true;
}

// =========================================
// ADMIN
// =========================================

function loginAdmin() {
  const pin = prompt("Masukkan PIN Admin:");
  if (pin === null) return false;

  if (pin === localStorage.getItem(KEY_PIN_ADMIN)) {
    adminLogin = true;

    if (elemen("statusAdmin")) {
      elemen("statusAdmin").textContent = "Admin berhasil login";
    }

    alert("Login berhasil!");
    return true;
  }

  alert("PIN salah!");
  return false;
}

function bukaAdmin() {
  if (!adminLogin && !loginAdmin()) return;

  const modal = elemen("modalAdmin");
  if (modal) modal.style.display = "block";

  isiPengaturan();
  tampilkanAdmin();
  tampilkanRiwayat();
}

function logoutAdmin() {
  adminLogin = false;

  if (elemen("statusAdmin")) {
    elemen("statusAdmin").textContent = "Admin belum login";
  }

  tutupModal("modalAdmin");
  alert("Admin berhasil logout.");
}

function gantiPinAdmin() {
  if (!wajibAdmin()) return;

  const lama = prompt("Masukkan PIN lama:");

  if (lama !== localStorage.getItem(KEY_PIN_ADMIN)) {
    alert("PIN lama salah!");
    return;
  }

  const baru = prompt("PIN baru minimal 6 angka:");

  if (!baru || !/^\d{6,}$/.test(baru)) {
    alert("PIN harus minimal 6 angka!");
    return;
  }

  const ulang = prompt("Ulangi PIN baru:");

  if (baru !== ulang) {
    alert("PIN tidak cocok!");
    return;
  }

  localStorage.setItem(KEY_PIN_ADMIN, baru);
  alert("PIN berhasil diganti!");
}

// =========================================
// PRODUK
// =========================================

function tampilkanProduk() {
  const area = elemen("daftarProduk");
  const pencarian = elemen("cariProduk");

  if (!area) return;

  const kata = pencarian
    ? pencarian.value.toLowerCase()
    : "";

  const hasil = produkList.filter(p =>
    String(p.nama).toLowerCase().includes(kata)
  );

  if (!hasil.length) {
    area.innerHTML = "<p>Produk belum tersedia.</p>";
    return;
  }

  area.innerHTML = hasil.map(p => {
    const stok = Number(p.stok) || 0;

    return `
      <div class="product-card">
        ${p.foto ? `
          <img src="${p.foto}"
            alt="${aman(p.nama)}"
            onerror="this.style.display='none'">
        ` : ""}

        <div class="product-info">
          <h3>${aman(p.nama)}</h3>
          <div class="product-price">${rupiah(p.harga)}</div>
          <div class="product-stock">Stok: ${stok}</div>

          <button class="add-button"
            onclick="tambahKeranjang('${aman(p.id)}')"
            ${stok <= 0 ? "disabled" : ""}>
            ${stok <= 0 ? "Stok Habis" : "+ Keranjang"}
          </button>
        </div>
      </div>
    `;
  }).join("");
}

// =========================================
// KERANJANG
// =========================================

function tambahKeranjang(id) {
  const produk = produkList.find(
    p => String(p.id) === String(id)
  );

  if (!produk) {
    alert("Produk tidak ditemukan.");
    return;
  }

  const stok = Number(produk.stok) || 0;

  if (stok <= 0) {
    alert("Stok produk habis.");
    return;
  }

  const item = keranjang.find(
    p => String(p.id) === String(id)
  );

  if (item) {
    if (Number(item.jumlah) >= stok) {
      alert("Jumlah sudah mencapai batas stok.");
      return;
    }

    item.jumlah++;
  } else {
    keranjang.push({
      id: produk.id,
      jumlah: 1
    });
  }

  updateKeranjang();
}

function updateKeranjang() {
  const jumlah = keranjang.reduce(
    (total, item) => total + Number(item.jumlah || 0),
    0
  );

  if (elemen("jumlahKeranjang")) {
    elemen("jumlahKeranjang").textContent = jumlah;
  }

  if (elemen("jumlahKeranjangBawah")) {
    elemen("jumlahKeranjangBawah").textContent = jumlah;
  }

  tampilkanIsiKeranjang();
}

function tampilkanIsiKeranjang() {
  const area = elemen("isiKeranjang");
  if (!area) return;

  if (!keranjang.length) {
    area.innerHTML = "<p>Keranjang masih kosong.</p>";
  } else {
    area.innerHTML = keranjang.map(item => {
      const p = produkList.find(
        x => String(x.id) === String(item.id)
      );

      if (!p) return "";

      return `
        <div class="admin-product">
          <strong>${aman(p.nama)}</strong>
          <p>${rupiah(p.harga)} x ${item.jumlah}</p>

          <button class="edit-button"
            onclick="ubahJumlah('${aman(p.id)}',-1)">−</button>

          <button class="edit-button"
            onclick="ubahJumlah('${aman(p.id)}',1)">+</button>

          <button class="delete-button"
            onclick="hapusKeranjang('${aman(p.id)}')">Hapus</button>
        </div>
      `;
    }).join("");
  }

  tampilkanTotal();
}

function ubahJumlah(id, perubahan) {
  const item = keranjang.find(
    p => String(p.id) === String(id)
  );

  const produk = produkList.find(
    p => String(p.id) === String(id)
  );

  if (!item || !produk) return;

  const baru = Number(item.jumlah) + perubahan;
  const stok = Number(produk.stok) || 0;

  if (baru > stok) {
    alert("Stok tidak mencukupi.");
    return;
  }

  if (baru <= 0) {
    hapusKeranjang(id);
    return;
  }

  item.jumlah = baru;
  updateKeranjang();
}

function hapusKeranjang(id) {
  keranjang = keranjang.filter(
    p => String(p.id) !== String(id)
  );

  updateKeranjang();
}

function bukaKeranjang() {
  tampilkanIsiKeranjang();

  const modal = elemen("modalKeranjang");
  if (modal) modal.style.display = "block";
}

function tutupModal(id) {
  const modal = elemen(id);
  if (modal) modal.style.display = "none";
}

function totalProdukBelanja() {
  return keranjang.reduce((total, item) => {
    const p = produkList.find(
      x => String(x.id) === String(item.id)
    );

    return total + (
      p ? Number(p.harga) * Number(item.jumlah) : 0
    );
  }, 0);
}

function tampilkanTotal() {
  const area = elemen("totalBelanja");
  if (!area) return;

  const subtotal = totalProdukBelanja();
  const ongkir = ongkirTerakhir !== null
    ? Number(ongkirTerakhir)
    : Number(pengaturan.minimum) || 0;

  area.innerHTML = `
    <p>Total produk: ${rupiah(subtotal)}</p>
    <p>Ongkir: ${rupiah(ongkir)}</p>
    <strong>Total pembayaran: ${rupiah(subtotal + ongkir)}</strong>
  `;
}

// =========================================
// GPS PELANGGAN
// =========================================

function ambilLokasi() {
  if (!navigator.geolocation) {
    alert("Browser tidak mendukung GPS.");
    return;
  }

  if (!window.isSecureContext) {
    alert("GPS membutuhkan HTTPS. Gunakan GitHub Pages atau APK dengan izin lokasi.");
    return;
  }

  const status = elemen("statusLokasi");

  if (status) status.textContent = "Mengambil lokasi...";

  navigator.geolocation.getCurrentPosition(
    posisi => {
      lokasiPelanggan = {
        lat: posisi.coords.latitude,
        lng: posisi.coords.longitude
      };

      jarakTerakhir = null;
      ongkirTerakhir = null;

      if (status) {
        status.textContent =
          "Lokasi berhasil diambil: " +
          lokasiPelanggan.lat.toFixed(6) + ", " +
          lokasiPelanggan.lng.toFixed(6);
      }

      hitungOngkir();
    },
    error => {
      const pesan = {
        1: "Izin lokasi ditolak. Aktifkan izin GPS.",
        2: "Lokasi tidak tersedia. Periksa GPS HP.",
        3: "Waktu pengambilan lokasi habis. Coba lagi."
      };

      const hasil = pesan[error.code] || "GPS gagal.";

      if (status) status.textContent = hasil;
      alert(hasil);

      // Checkout tetap bisa menggunakan ongkir minimum.
      ongkirTerakhir = null;
      jarakTerakhir = null;
      tampilkanTotal();
    },
    {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 0
    }
  );
}

function ambilLokasiGPS() {
  ambilLokasi();
}

// =========================================
// JARAK DAN ONGKIR
// =========================================

function hitungJarak(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const rad = x => x * Math.PI / 180;

  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) *
    Math.cos(rad(lat2)) *
    Math.sin(dLon / 2) ** 2;

  return 2 * R * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );
}

function hitungOngkir() {
  if (!lokasiPelanggan) {
    alert("Ambil lokasi GPS pelanggan terlebih dahulu.");
    return;
  }

  if (
    pengaturan.lat === "" ||
    pengaturan.lng === "" ||
    !Number.isFinite(Number(pengaturan.lat)) ||
    !Number.isFinite(Number(pengaturan.lng))
  ) {
    alert("Lokasi toko belum diatur. Ongkir minimum akan digunakan saat Checkout.");
    tampilkanTotal();
    return;
  }

  jarakTerakhir = hitungJarak(
    lokasiPelanggan.lat,
    lokasiPelanggan.lng,
    Number(pengaturan.lat),
    Number(pengaturan.lng)
  );

  ongkirTerakhir = Math.max(
    Number(pengaturan.minimum) || 0,
    Math.ceil(
      jarakTerakhir * (Number(pengaturan.tarif) || 0)
    )
  );

  const area = elemen("hasilOngkir");

  if (area) {
    area.innerHTML = `
      <p>Jarak garis lurus:
        <strong>${jarakTerakhir.toFixed(2)} km</strong>
      </p>
      <p>Estimasi ongkir:
        <strong>${rupiah(ongkirTerakhir)}</strong>
      </p>
      <small>Jarak ini adalah jarak garis lurus, bukan jarak jalan raya.</small>
    `;
  }

  tampilkanTotal();
}

// =========================================
// CHECKOUT WHATSAPP
// GPS TIDAK WAJIB
// =========================================

function checkout() {
  if (!keranjang.length) {
    alert("Keranjang masih kosong.");
    return;
  }

  const nama = elemen("namaPelanggan").value.trim();
  const telepon = elemen("teleponPelanggan").value.trim();
  const alamat = elemen("alamatPelanggan").value.trim();

  if (!nama || !telepon || !alamat) {
    alert("Lengkapi nama, nomor HP dan alamat.");
    return;
  }

  const nomor = String(pengaturan.whatsapp || "").replace(/\D/g, "");

  if (!/^\d{8,15}$/.test(nomor)) {
    alert("Nomor WhatsApp toko belum diatur atau tidak valid. Periksa menu Admin.");
    return;
  }

  // Periksa stok sebelum pesanan dibuat
  for (const item of keranjang) {
    const p = produkList.find(
      x => String(x.id) === String(item.id)
    );

    if (!p || Number(p.stok) < Number(item.jumlah)) {
      alert("Stok tidak mencukupi: " + (p ? p.nama : "Produk"));
      return;
    }
  }

  const subtotal = totalProdukBelanja();

  // Jika GPS berhasil dan ongkir sudah dihitung,
  // gunakan ongkir jarak. Jika tidak, gunakan minimum.
  const ongkir = ongkirTerakhir !== null
    ? Number(ongkirTerakhir)
    : Number(pengaturan.minimum) || 0;

  const total = subtotal + ongkir;

  const pesanan = {
    id: Date.now(),
    tanggal: new Date().toLocaleString("id-ID"),
    nama,
    telepon,
    alamat,
    lokasi: lokasiPelanggan ? { ...lokasiPelanggan } : null,
    jarak: jarakTerakhir,
    ongkir,
    subtotal,
    total,
    status: "Menunggu konfirmasi",
    produk: keranjang.map(item => {
      const p = produkList.find(
        x => String(x.id) === String(item.id)
      );

      return {
        id: p.id,
        nama: p.nama,
        harga: Number(p.harga),
        jumlah: Number(item.jumlah)
      };
    })
  };

  let pesan =
    `PESANAN BARU - ${pengaturan.namaToko}\n\n` +
    `Nama: ${nama}\n` +
    `Telepon: ${telepon}\n` +
    `Alamat: ${alamat}\n\n` +
    `DAFTAR BELANJA:\n`;

  pesanan.produk.forEach(p => {
    pesan += `${p.nama} x ${p.jumlah} = ${rupiah(p.harga * p.jumlah)}\n`;
  });

  pesan +=
    `\nSubtotal: ${rupiah(subtotal)}` +
    `\nOngkir: ${rupiah(ongkir)}` +
    `\nTOTAL: ${rupiah(total)}`;

  if (lokasiPelanggan) {
    pesan +=
      `\nLokasi pelanggan: https://www.google.com/maps?q=${lokasiPelanggan.lat},${lokasiPelanggan.lng}`;
  } else {
    pesan += "\nLokasi GPS: Tidak tersedia";
  }

  const url = "https://wa.me/" + nomor +
    "?text=" + encodeURIComponent(pesan);

  // Kurangi stok dan simpan riwayat pesanan
  pesanan.produk.forEach(item => {
    const p = produkList.find(
      x => String(x.id) === String(item.id)
    );

    if (p) {
      p.stok = Math.max(
        0,
        Number(p.stok) - Number(item.jumlah)
      );
    }
  });

  daftarPesanan.unshift(pesanan);
  simpanData();

  keranjang = [];
  lokasiPelanggan = null;
  jarakTerakhir = null;
  ongkirTerakhir = null;

  if (elemen("statusLokasi")) {
    elemen("statusLokasi").textContent = "Lokasi belum diambil.";
  }

  if (elemen("hasilOngkir")) {
    elemen("hasilOngkir").innerHTML = "";
  }

  updateKeranjang();
  tampilkanProduk();
  tutupModal("modalKeranjang");

  alert("Pesanan berhasil dibuat. Silakan kirim melalui WhatsApp.");

  window.location.href = url;
}

// =========================================
// DASHBOARD ADMIN
// =========================================

function tampilkanAdmin() {
  if (!wajibAdmin()) return;

  const produk = elemen("totalProduk");
  const stok = elemen("totalStok");
  const pesanan = elemen("totalPesanan");

  if (produk) produk.textContent = produkList.length;

  if (stok) {
    stok.textContent = produkList.reduce(
      (a, p) => a + (Number(p.stok) || 0), 0
    );
  }

  if (pesanan) pesanan.textContent = daftarPesanan.length;

  const area = elemen("daftarAdminProduk");
  if (!area) return;

  area.innerHTML = produkList.map(p => `
    <div class="admin-product">
      <strong>${aman(p.nama)}</strong>
      <p>${rupiah(p.harga)} | Stok ${Number(p.stok) || 0}</p>

      <button class="edit-button"
        onclick="editProduk('${aman(p.id)}')">Edit</button>

      <button class="delete-button"
        onclick="hapusProduk('${aman(p.id)}')">Hapus</button>
    </div>
  `).join("") || "<p>Belum ada produk.</p>";
}

// =========================================
// FOTO PRODUK DARI GALERI
// =========================================

function pasangInputFoto() {
  const inputFoto = elemen("fotoProduk");
  if (!inputFoto) return;

  inputFoto.addEventListener("change", function(e) {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Pilih file gambar.");
      this.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert("Ukuran foto maksimal 2 MB.");
      this.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = function(event) {
      fotoBaru = event.target.result;

      const preview = elemen("previewFoto");

      if (preview) {
        preview.innerHTML =
          `<img src="${fotoBaru}" alt="Preview foto">`;
      }
    };

    reader.readAsDataURL(file);
  });
}

// =========================================
// SIMPAN DAN EDIT PRODUK
// =========================================

function simpanProduk() {
  if (!wajibAdmin()) return;

  const id = elemen("produkId").value;
  const nama = elemen("namaProduk").value.trim();
  const hargaInput = elemen("hargaProduk").value;
  const stokInput = elemen("stokProduk").value;
  const harga = Number(hargaInput);
  const stok = Number(stokInput);
  const deskripsi = elemen("deskripsiProduk").value.trim();

  if (
    !nama ||
    hargaInput === "" ||
    stokInput === "" ||
    !Number.isFinite(harga) ||
    !Number.isInteger(stok) ||
    harga < 0 ||
    stok < 0
  ) {
    alert("Lengkapi data produk dengan benar.");
    return;
  }

  const lama = produkList.find(
    p => String(p.id) === String(id)
  );

  const produk = {
    id: id || String(Date.now()),
    nama,
    harga,
    stok,
    deskripsi,
    foto: fotoBaru || (lama ? lama.foto : "")
  };

  if (lama) {
    produkList = produkList.map(
      p => String(p.id) === String(id) ? produk : p
    );
  } else {
    produkList.push(produk);
  }

  simpanData();
  resetFormProduk();
  tampilkanProduk();
  tampilkanAdmin();

  alert("Produk berhasil disimpan.");
}

function editProduk(id) {
  if (!wajibAdmin()) return;

  const p = produkList.find(
    x => String(x.id) === String(id)
  );

  if (!p) return;

  elemen("produkId").value = p.id;
  elemen("namaProduk").value = p.nama;
  elemen("hargaProduk").value = p.harga;
  elemen("stokProduk").value = p.stok;
  elemen("deskripsiProduk").value = p.deskripsi || "";

  fotoBaru = "";

  elemen("previewFoto").innerHTML =
    p.foto ? `<img src="${p.foto}" alt="Foto produk">` : "";

  elemen("modalAdmin").scrollTop = 0;
}

function resetFormProduk() {
  elemen("produkId").value = "";
  elemen("namaProduk").value = "";
  elemen("hargaProduk").value = "";
  elemen("stokProduk").value = "";
  elemen("deskripsiProduk").value = "";
  elemen("fotoProduk").value = "";
  elemen("previewFoto").innerHTML = "";

  fotoBaru = "";
}

function hapusProduk(id) {
  if (!wajibAdmin()) return;

  if (!confirm("Yakin ingin menghapus produk ini?")) return;

  produkList = produkList.filter(
    p => String(p.id) !== String(id)
  );

  keranjang = keranjang.filter(
    p => String(p.id) !== String(id)
  );

  simpanData();
  updateKeranjang();
  tampilkanProduk();
  tampilkanAdmin();
}

// =========================================
// PENGATURAN TOKO
// =========================================

function isiPengaturan() {
  if (!wajibAdmin()) return;

  elemen("inputNamaToko").value = pengaturan.namaToko || "";
  elemen("nomorWhatsApp").value = pengaturan.whatsapp || "";
  elemen("lokasiTokoLat").value = pengaturan.lat ?? "";
  elemen("lokasiTokoLng").value = pengaturan.lng ?? "";
  elemen("tarifOngkir").value = pengaturan.tarif ?? 2000;
  elemen("ongkirMinimum").value = pengaturan.minimum ?? 5000;
}

function simpanPengaturan() {
  if (!wajibAdmin()) return;

  const nama = elemen("inputNamaToko").value.trim();
  const wa = elemen("nomorWhatsApp").value.trim();
  const lat = elemen("lokasiTokoLat").value.trim();
  const lng = elemen("lokasiTokoLng").value.trim();
  const tarif = elemen("tarifOngkir").value;
  const minimum = elemen("ongkirMinimum").value;

  if (!nama || !/^\d{8,15}$/.test(wa.replace(/\D/g, ""))) {
    alert("Isi nama toko dan nomor WhatsApp yang benar.");
    return;
  }

  if ((lat === "") !== (lng === "")) {
    alert("Latitude dan longitude harus diisi bersama.");
    return;
  }

  if (lat !== "" && (
    !Number.isFinite(Number(lat)) ||
    Number(lat) < -90 || Number(lat) > 90 ||
    !Number.isFinite(Number(lng)) ||
    Number(lng) < -180 || Number(lng) > 180
  )) {
    alert("Koordinat toko tidak valid.");
    return;
  }

  if (
    tarif === "" || minimum === "" ||
    !Number.isFinite(Number(tarif)) ||
    !Number.isFinite(Number(minimum)) ||
    Number(tarif) < 0 || Number(minimum) < 0
  ) {
    alert("Tarif dan ongkir minimum tidak valid.");
    return;
  }

  pengaturan = {
    namaToko: nama,
    whatsapp: wa.replace(/\D/g, ""),
    lat,
    lng,
    tarif: Number(tarif),
    minimum: Number(minimum)
  };

  simpanData();

  if (elemen("namaToko")) {
    elemen("namaToko").textContent = nama;
  }

  tampilkanTotal();
  alert("Pengaturan toko berhasil disimpan.");
}

// =========================================
// RIWAYAT PESANAN
// =========================================

function tampilkanRiwayat() {
  if (!wajibAdmin()) return;

  const area = elemen("riwayatPesanan");
  if (!area) return;

  if (!daftarPesanan.length) {
    area.innerHTML = "<p>Belum ada pesanan.</p>";
    return;
  }

  area.innerHTML = daftarPesanan.map(p => `
    <div class="order-item">
      <strong>${aman(p.nama)}</strong>
      <p>${aman(p.tanggal)}</p>

      <p>${(p.produk || []).map(x =>
        `${aman(x.nama)} x ${x.jumlah}`
      ).join("<br>")}</p>

      <p>Telepon: ${aman(p.telepon)}</p>
      <p>Alamat: ${aman(p.alamat)}</p>

      <strong>Total: ${rupiah(p.total)}</strong>
      <p>Status: ${aman(p.status)}</p>

      <button class="edit-button"
        onclick="ubahStatusPesanan(${Number(p.id)})">
        Tandai Selesai
      </button>

      ${p.lokasi ? `
        <p>
          <a target="_blank"
            href="https://www.google.com/maps?q=${p.lokasi.lat},${p.lokasi.lng}">
            Lihat lokasi pelanggan
          </a>
        </p>
      ` : ""}
    </div>
  `).join("");
}

function ubahStatusPesanan(id) {
  if (!wajibAdmin()) return;

  const pesanan = daftarPesanan.find(
    p => Number(p.id) === Number(id)
  );

  if (!pesanan) return;

  pesanan.status = "Selesai";

  simpanData();
  tampilkanRiwayat();
}

function hapusSemuaPesanan() {
  if (!wajibAdmin()) return;

  if (!confirm("Hapus seluruh riwayat pesanan?")) return;

  daftarPesanan = [];

  simpanData();
  tampilkanRiwayat();
  tampilkanAdmin();
}

// =========================================
// MULAI APLIKASI
// =========================================

function mulaiAplikasi() {
  const nama = elemen("namaToko");

  if (nama) {
    nama.textContent = pengaturan.namaToko || "PelangganKu";
  }

  pasangInputFoto();
  tampilkanProduk();
  updateKeranjang();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mulaiAplikasi);
} else {
  mulaiAplikasi();
}

/* =========================================
   SELESAI - PELANGGANKU
========================================= */
function ambilLokasiPelanggan() {
  if (!navigator.geolocation) {
    alert("HP atau browser tidak mendukung GPS.");
    return;
  }
  
  navigator.geolocation.getCurrentPosition(
    function(posisi) {
      lokasiPelanggan = {
        lat: posisi.coords.latitude,
        lng: posisi.coords.longitude
      };
      
      alert(
        "GPS berhasil!\n" +
        "Latitude: " + lokasiPelanggan.lat +
        "\nLongitude: " + lokasiPelanggan.lng
      );
    },
    function(error) {
      alert("GPS gagal: " + error.message);
    },
    {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 0
    }
  );
}
