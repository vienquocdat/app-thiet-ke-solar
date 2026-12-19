// Phần 3 – tính vị trí mặt trời và bóng đổ (không có giao diện, để dễ kiểm tra).
// Toạ độ: x, y = mặt bằng (mét, y hướng xuống như trên ảnh); z = chiều cao, mốc 0 = mái chính (mảng mái đầu tiên).
//   - Mọi vật chắn nắng là khối lăng trụ đứng: đáy và đỉnh là 2 mặt phẳng (có thể dốc).
//   - Bóng của 1 khối lên 1 mặt mái = chiếu các đỉnh nằm trên mặt đó theo tia nắng rồi lấy hình bao.
//   - Tấm pin "bị che" khi bóng chạm vào tấm, dù chỉ 1 phần (người dùng chốt 19/12/2026).
const BongDo = (() => {
  const SO = (x) => typeof x === 'number' && isFinite(x);
  const RAD = Math.PI / 180;
  const THANH_HOA = { lat: 19.8, lng: 105.78 };   // dùng khi hồ sơ chưa có GPS (người dùng cho)
  const NGAY = 21;                                // ngày đại diện mỗi tháng
  const BUOC = 1 / 6;                             // tính theo từng 10 phút
  const CHAM_M = 0.01;                            // bóng lấn vào tấm quá 1 cm mới tính là chạm
  const DAY_DAT = -100;                           // khối nhà kéo xuống tận đất
  const CAO_AP_MAI = 0.12;                        // tấm áp mái cách mặt mái (giống hình 3D)
  const CFG = ['bongGioDau', 'bongGioCuoi', 'bongMucVua', 'bongMucNhieu'];

  // ---------- Mặt trời (công thức NOAA) ----------
  // gio: giờ đồng hồ Việt Nam (8,5 = 8 giờ 30). Trả về độ cao và hướng (độ, 0 = Bắc, 90 = Đông).
  function matTroi({ lat, lng }, nam, thang, ngay, gio) {
    const n = Date.UTC(nam, thang - 1, ngay) / 864e5 - 10957 - 0.5 + (gio - 7) / 24, T = n / 36525;
    const L = ((280.46646 + T * 36000.76983) % 360 + 360) % 360, M = (357.52911 + T * 35999.05029) * RAD;
    const C = (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
    const om = (125.04 - 1934.136 * T) * RAD, lam = (L + C - 0.00569 - 0.00478 * Math.sin(om)) * RAD;
    const e = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(om)) * RAD, dec = Math.asin(Math.sin(e) * Math.sin(lam));
    const y = Math.tan(e / 2) ** 2, ec = 0.016708634, L0 = L * RAD;
    const eot = 4 / RAD * (y * Math.sin(2 * L0) - 2 * ec * Math.sin(M) + 4 * ec * y * Math.sin(M) * Math.cos(2 * L0)
      - 0.5 * y * y * Math.sin(4 * L0) - 1.25 * ec * ec * Math.sin(2 * M));
    const ha = ((gio * 60 + eot + 4 * lng - 420) / 4 - 180) * RAD, la = lat * RAD;
    const cao = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
    const huong = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha));
    return { cao: cao / RAD, huong: (huong / RAD + 360) % 360 };
  }
  const viTri = (hs) => {
    const t = hs.khach && hs.khach.toaDo;
    return t && SO(t.lat) && SO(t.lng) ? { lat: t.lat, lng: t.lng, gps: true } : { ...THANH_HOA, gps: false };
  };
  const TEN_HUONG = ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'];
  const tenHuong = (do_) => TEN_HUONG[Math.round((((do_ % 360) + 360) % 360) / 45) % 8];

  // Hướng Bắc trên mặt bằng. mai.huongBac = góc mũi tên Bắc trên ảnh, quay theo kim đồng hồ từ phía trên ảnh.
  function bacMatBang(mai, f) {
    if (!SO(mai.huongBac)) return null;
    const m = mai.mangMai.find(x => x.diem.length >= 3), c = HH.trongTam(m.diem), fm = f.mang(m);
    const a = fm(c), b = fm([c[0] + Math.sin(mai.huongBac * RAD), c[1] - Math.cos(mai.huongBac * RAD)]), l = HH.kc(a, b) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  }
  // Vectơ chỉ về phía mặt trời. Hướng Đông = hướng Bắc quay 90° theo kim đồng hồ trên mặt bằng.
  function vecto(mt, bac) {
    const c = Math.cos(mt.cao * RAD), n = Math.cos(mt.huong * RAD) * c, d = Math.sin(mt.huong * RAD) * c;
    return { x: bac[0] * n - bac[1] * d, y: bac[1] * n + bac[0] * d, z: Math.sin(mt.cao * RAD) };
  }

  // ---------- Mặt phẳng, chiều cao mái ----------
  const tai = (mp, p) => mp.a * p[0] + mp.b * p[1] + mp.c;
  const ngang = (c) => ({ a: 0, b: 0, c });
  const nang = (mp, d) => ({ ...mp, c: mp.c + d });
  function matTuHam(h) { const c = h([0, 0]); return { a: h([1, 0]) - c, b: h([0, 1]) - c, c }; }

  // Gắn cho từng mảng: caoDo (m), tanDoc, hMai(p) = chiều cao mặt mái tại điểm p. Dốc lên kể từ cạnh xếp hàng (vạch cam).
  function ganMatMai(dsNC) {
    dsNC.forEach((nc, i) => {
      const m = nc.mang, cd = i === 0 ? 0 : m.d3 && m.d3.caoDoM;
      nc.caoDo = SO(cd) ? cd : 0;
      nc.tanDoc = Math.tan((SO(m.doDocDo) ? m.doDocDo : 0) * RAD);
      const vThap = Math.min(...nc.P.map(p => nc.H.sangRieng(p)[1]));
      nc.hMai = (p) => nc.caoDo + (nc.H.sangRieng(p)[1] - vThap) * nc.tanDoc;
    });
    return dsNC;
  }

  // Mặt mái làm mốc chiều cao của 1 vật cản; tuDat = khối dựng từ mặt đất lên.
  //   Nhà cao: đo từ mặt mái ngay chân tường (lấy giữa đoạn tường sát mái). Vật khác: mặt mái tại tâm vật.
  function mocVatCan(vc, P, dsNC) {
    const tam = HH.trongTam(P);
    if (vc.loai !== 'nha-cao') {
      const trong = dsNC.find(nc => HH.namTrong(tam, nc.P));
      return { mat: (trong || dsNC[0]).hMai(tam), tuDat: !trong && ['tum', 'khac'].includes(vc.loai) };
    }
    let tot = null;
    const ds = dsNC.filter(nc => nc.mang.id === vc.mang);
    for (const nc of ds.length ? ds : dsNC) {
      const diem = [];
      P.forEach((a, i) => { const b = P[(i + 1) % P.length];
        for (let k = 0; k <= 40; k++) {
          const p = [a[0] + (b[0] - a[0]) * k / 40, a[1] + (b[1] - a[1]) * k / 40];
          const d = HH.namTrong(p, nc.P) ? 0 : Math.min(...nc.P.map((q, j) => HH.kcDenDoan(p, q, nc.P[(j + 1) % nc.P.length])));
          diem.push({ p, d });
        } });
      const min = Math.min(...diem.map(x => x.d));
      if (!tot || min < tot.min) tot = { min, nc, p: HH.trongTam(diem.filter(x => x.d <= min + 0.05).map(x => x.p)) };
    }
    return { mat: tot.nc.hMai(tot.p), tuDat: true };
  }

  // ---------- Khung nâng: gom các hàng tấm sát nhau thành từng dãy (dùng chung với hình 3D) ----------
  function dayKhung(nc, tams, tp) {
    const x = nc.mang.xep, tanT = Math.tan((SO(x.gocNghieng) ? x.gocNghieng : 0) * RAD), nguoc = x.mepThap === 'nguoc';
    const H = nc.caoDo + (SO(x.caoKhungM) ? x.caoKhungM : 2);
    const ds = tams.map(tam => {
      const kt = XepPin.kichThuoc(nc.mang, tam.huong, tp);
      return { tam, v0: tam.v - kt.dv / 2, v1: tam.v + kt.dv / 2, u0: tam.u - kt.wu / 2, u1: tam.u + kt.wu / 2 };
    }).sort((a, b) => a.v0 - b.v0);
    const day = [];
    for (const o of ds) {
      const c = day[day.length - 1];
      if (c && o.v0 <= c.v1 + 0.15) { c.ds.push(o); c.v1 = Math.max(c.v1, o.v1); c.u0 = Math.min(c.u0, o.u0); c.u1 = Math.max(c.u1, o.u1); }
      else day.push({ ds: [o], v0: o.v0, v1: o.v1, u0: o.u0, u1: o.u1 });
    }
    for (const d of day) {
      d.vThap = nguoc ? d.v1 : d.v0; d.vCao = nguoc ? d.v0 : d.v1;
      d.yTam = (v) => H + Math.abs(v - d.vThap) * tanT + 0.07;
      const dau = nguoc ? -1 : 1;
      d.mp = matTuHam((p) => H + (nc.H.sangRieng(p)[1] - d.vThap) * dau * tanT + 0.07);
    }
    return { day, H, tanT, nguoc };
  }

  // ---------- Dựng cảnh: các khối chắn nắng + các tấm pin ----------
  // Trả về { dsNC, khoi: [{ ten, P, day, dinh }], nhom: [{ mp, nc, tam: [{ id, P }] }], bac }
  function dungCanh(hs, f, tp) {
    const dsNC = ganMatMai(XepPin.nguCanh(hs.mai, f)), khoi = [], nhom = [];
    const them = (ten, P, day, dinh, phu = {}) => { for (const Q of HH.catLoi(P)) khoi.push({ ten, P: Q, day, dinh, ...phu }); };
    for (const nc of dsNC) {
      nc.mp = matTuHam(nc.hMai);
      const ten = nc.mang.ten || 'Mảng mái', lc = nc.mang.d3 && nc.mang.d3.lanCanM;
      them(ten, nc.P, ngang(DAY_DAT), nc.mp);
      if (SO(lc) && lc > 0) {
        const I = HH.thuVao(nc.P, 0.15), n = nc.P.length;
        nc.P.forEach((p, i) => { const j = (i + 1) % n; them(`Lan can ${ten}`, [p, nc.P[j], I[j], I[i]], nc.mp, nang(nc.mp, lc)); });
      }
    }
    for (const vc of hs.mai.vatCan.filter(v => v.diem.length >= 3 && SO(v.caoM) && v.caoM > 0)) {
      let P = vc.diem.map(f.vatCan(vc));
      const { mat, tuDat } = mocVatCan(vc, P, dsNC), c = HH.trongTam(P);
      // Cột anten: ô vuông trên ảnh chỉ là ký hiệu, bóng tính theo cột tròn 6 cm như hình 3D.
      if (vc.loai === 'anten') P = HH.hinhChuNhat(c[0], c[1], 0.06, 0.06);
      if (vc.loai === 'cay') {
        const u = [(P[1][0] - P[0][0]) / 2, (P[1][1] - P[0][1]) / 2], v = [(P[2][0] - P[1][0]) / 2, (P[2][1] - P[1][1]) / 2];
        P = Array.from({ length: 12 }, (_, k) => { const x = Math.cos(k * Math.PI / 6), y = Math.sin(k * Math.PI / 6); return [c[0] + u[0] * x + v[0] * y, c[1] + u[1] * x + v[1] * y]; });
      }
      them(ManVeMai.tenVatCan(vc), P, ngang(tuDat ? DAY_DAT : mat), ngang(mat + vc.caoM), { id: vc.id });
    }
    const coTP = tp && SO(tp.daiMm) && SO(tp.rongMm);
    for (const nc of coTP && hs.xepPin ? dsNC : []) {
      const tams = hs.xepPin.tam.filter(t => t.mang === nc.mang.id), hinh = (t) => ({ id: t.id, P: XepPin.daGiacTamChung(nc, t, tp) });
      if (!tams.length) continue;
      if (nc.mang.xep.kieuLap !== 'khung-nang') { nhom.push({ nc, mp: nang(nc.mp, CAO_AP_MAI), tam: tams.map(hinh) }); continue; }
      for (const d of dayKhung(nc, tams, tp).day) {
        const g = { nc, mp: d.mp, tam: d.ds.map(o => hinh(o.tam)) };
        nhom.push(g);
        // Dãy kín tấm thì gộp thành 1 khối cho nhẹ máy; dãy thủng lỗ thì tính từng tấm.
        const dt = (d.u1 - d.u0) * (d.v1 - d.v0), kin = g.tam.reduce((s, t) => s + HH.dienTich(t.P), 0) > dt * 0.95;
        const R = kin ? [[[d.u0, d.v0], [d.u1, d.v0], [d.u1, d.v1], [d.u0, d.v1]].map(nc.H.sangChung)] : g.tam.map(t => t.P);
        for (const P of R) them('Dãy pin bên cạnh', P, nang(d.mp, -0.04), d.mp, { laPin: true });
      }
    }
    return { dsNC, khoi, nhom, bac: bacMatBang(hs.mai, f), dem: new Map() };
  }

  // ---------- Bóng của 1 khối lên 1 mặt phẳng ----------
  // Phần khối nằm phía trên mặt mp: danh sách [x, y, độ cao so với mp]. null = khối không nhô lên khỏi mặt này.
  function phanTren(k, mp) {
    const n = k.P.length, ht = k.P.map(p => tai(k.dinh, p) - tai(mp, p)), hb = k.P.map(p => tai(k.day, p) - tai(mp, p));
    if (Math.max(...ht) < 0.01) return null;
    const ds = [];
    const cat = (h, i, j) => { if (h[i] * h[j] < 0) { const t = h[i] / (h[i] - h[j]), a = k.P[i], b = k.P[j]; ds.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0]); } };
    for (let i = 0; i < n; i++) {
      if (ht[i] >= 0) ds.push([...k.P[i], ht[i]], [...k.P[i], Math.max(hb[i], 0)]);
      cat(ht, i, (i + 1) % n); cat(hb, i, (i + 1) % n);
    }
    return ds;
  }
  function baoLoi(ds) {          // hình bao lồi, luôn cùng 1 chiều quay
    const s = ds.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), nua = (q) => {
      const r = [];
      for (const p of q) {
        while (r.length > 1 && (r[r.length - 1][0] - r[r.length - 2][0]) * (p[1] - r[r.length - 2][1]) - (r[r.length - 1][1] - r[r.length - 2][1]) * (p[0] - r[r.length - 2][0]) <= 1e-12) r.pop();
        r.push(p);
      }
      r.pop(); return r;
    };
    return [...nua(s), ...nua(s.reverse())];
  }
  const huongNang = (mp, s) => s.z - mp.a * s.x - mp.b * s.y;      // ≤ 0: mặt trời ở phía sau mặt này
  // Các hình bóng trên mặt mp: [{ khoi, P }]. null = cả mặt khuất nắng.
  function bongTren(canh, mp, s, khung) {
    const D = huongNang(mp, s);
    if (D <= 0.005) return null;
    const khoa = `${mp.a}|${mp.b}|${mp.c}`;
    if (!canh.dem.has(khoa)) canh.dem.set(khoa, canh.khoi.map(k => ({ khoi: k, ds: phanTren(k, mp) })).filter(x => x.ds));
    const kq = [];
    for (const { khoi, ds } of canh.dem.get(khoa)) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      const q = ds.map(([x, y, h]) => {
        const a = x - h / D * s.x, b = y - h / D * s.y;
        if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b;
        return [a, b];
      });
      if (khung && (x1 < khung[0] || x0 > khung[2] || y1 < khung[1] || y0 > khung[3])) continue;
      const P = baoLoi(q);
      if (P.length >= 3) kq.push({ khoi, P });
    }
    return kq;
  }
  // 2 hình lồi lấn vào nhau quá CHAM_M.
  function cham(A, B) {
    for (const H of [A, B]) for (let i = 0; i < H.length; i++) {
      const a = H[i], b = H[(i + 1) % H.length], L = HH.kc(a, b);
      if (L < 1e-9) continue;
      const nx = (b[1] - a[1]) / L, ny = (a[0] - b[0]) / L;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const p of A) { const t = p[0] * nx + p[1] * ny; if (t < a0) a0 = t; if (t > a1) a1 = t; }
      for (const p of B) { const t = p[0] * nx + p[1] * ny; if (t < b0) b0 = t; if (t > b1) b1 = t; }
      if (a1 <= b0 + CHAM_M || b1 <= a0 + CHAM_M) return false;
    }
    return true;
  }
  const hopBao = (ds) => { const x = ds.map(p => p[0]), y = ds.map(p => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };

  // ---------- Số giờ bị che trong 1 ngày đại diện của tháng ----------
  // Trả về { tam: Map(id → { gio, do: Map(tên vật → giờ), mat }) , mat }: mat = phần nắng bị che trong ngày (0–1).
  //   Mỗi thời điểm được tính nặng nhẹ theo góc nắng chiếu vào tấm; tấm bị che coi như mất hết điện lúc đó.
  function tinhThang(canh, noi, nam, thang, gioDau, gioCuoi) {
    const tam = new Map();
    let tong = 0, mat = 0;
    for (const g of canh.nhom) { g.khung = g.khung || hopBao(g.tam.flatMap(t => t.P)); for (const t of g.tam) tam.set(t.id, { gio: 0, do: new Map(), tong: 0, mat: 0 }); }
    for (let i = 0; i < 24 / BUOC; i++) {
      const gio = (i + 0.5) * BUOC, mt = matTroi(noi, nam, thang, NGAY, gio);
      if (mt.cao <= 0.5) continue;
      const s = vecto(mt, canh.bac), trongKhung = gio > gioDau && gio < gioCuoi;
      for (const g of canh.nhom) {
        const bong = bongTren(canh, g.mp, s, g.khung), w = bong ? huongNang(g.mp, s) / Math.hypot(1, g.mp.a, g.mp.b) : 0;
        for (const t of g.tam) {
          const o = tam.get(t.id), ten = bong ? new Set() : new Set(['mặt trời ở phía sau tấm']);
          if (bong) for (const b of bong) if (!ten.has(b.khoi.ten) && cham(t.P, b.P)) ten.add(b.khoi.ten);
          o.tong += w; tong += w;
          if (!ten.size) continue;
          o.mat += w; mat += w;
          if (trongKhung) { o.gio += BUOC; for (const x of ten) o.do.set(x, (o.do.get(x) || 0) + BUOC); }
        }
      }
    }
    for (const o of tam.values()) o.mat = o.tong ? o.mat / o.tong : 0;
    return { tam, mat: tong ? mat / tong : 0 };
  }

  // Cả năm: 12 tháng + ước tính phần sản lượng mất (theo giờ nắng đỉnh từng tháng trong Cài đặt).
  function tinhNam(canh, noi, nam, cfg, nangThang) {
    const thang = Array.from({ length: 12 }, (_, i) => tinhThang(canh, noi, nam, i + 1, cfg.bongGioDau, cfg.bongGioCuoi));
    let matNam = null;
    if (nangThang && nangThang.length === 12 && nangThang.every(SO)) {
      const sl = nangThang.map((h, i) => h * TaiChinh.NGAY[i]), tong = sl.reduce((a, b) => a + b, 0);
      matNam = tong ? sl.reduce((s, x, i) => s + x * thang[i].mat, 0) / tong : null;
    }
    return { thang, matNam };
  }

  // ---------- Thiếu số liệu gì thì chưa tính được bóng ----------
  function thieu(hs, cfg) {
    const ds = [], h = (b) => `#/ho-so/${hs.id}/${b}`;
    if (!SO(hs.mai.huongBac)) ds.push({ chu: 'Hướng Bắc (bước Vẽ mái)', href: h('ve-mai') });
    for (const o of ManThongSo.dsO(hs)) {
      if ((o.nhom === 'Mảng mái' || o.nhom === 'Vật cản') && o.kieu === 'so' && o.batBuoc && ManThongSo.thieuO(o)) ds.push({ chu: o.nhan, href: h('thong-so') });
    }
    if (!CFG.every(k => SO(cfg[k])) || cfg.bongGioDau >= cfg.bongGioCuoi) ds.push({ chu: 'Giờ xét bóng và mốc tô màu (Cài đặt)', href: '#/cai-dat/cau-hinh' });
    return ds;
  }
  async function cauHinh() {
    const c = {};
    for (const k of CFG) c[k] = await DuLieu.giaTri('cau-hinh', k);
    return c;
  }
  // Mức tô màu: 0 không bị che, 1 ít, 2 vừa, 3 nhiều.
  const muc = (gio, cfg) => gio < 0.01 ? 0 : gio < cfg.bongMucVua - 0.01 ? 1 : gio <= cfg.bongMucNhieu + 0.01 ? 2 : 3;

  return { matTroi, viTri, tenHuong, vecto, ganMatMai, mocVatCan, dayKhung, dungCanh, bongTren, tinhThang, tinhNam, thieu, cauHinh, muc, tai, NGAY, SO };
})();
