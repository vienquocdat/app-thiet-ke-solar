// Giai đoạn 3 – phần tính toán xếp pin (không có giao diện, để dễ kiểm tra).
// Mỗi mảng mái có 1 hệ trục riêng: trục u chạy dọc "cạnh xếp hàng", trục v vuông góc hướng vào trong mái.
// Tấm pin lưu theo toạ độ tâm (u, v) bằng mét trong hệ trục của mảng đó.
const XepPin = (() => {
  const SO = (x) => typeof x === 'number' && isFinite(x);
  const SAI_SO = 0.002; // cho phép lệch 2 mm khi kiểm tra (do làm tròn số)

  function canhDaiNhat(P) {
    let k = 0;
    P.forEach((a, i) => { if (HH.kc(a, P[(i + 1) % P.length]) > HH.kc(P[k], P[(k + 1) % P.length])) k = i; });
    return k;
  }

  function caiDatMacDinh(mang, P) {
    const ngoai = P.map((_, i) => i).filter(i => laCanhNgoai(P, i)).sort((a, b) => HH.kc(P[b], P[(b + 1) % P.length]) - HH.kc(P[a], P[(a + 1) % P.length]));
    return {
      kieuLap: mang.loai === 'ton' ? 'ap-mai' : 'khung-nang',
      canhGoc: ngoai.length ? ngoai[0] : canhDaiNhat(P),
      huong: 'doc',            // dọc: cạnh dài của tấm vuông góc với cạnh xếp hàng
      gocNghieng: null,        // góc nghiêng tấm trên khung nâng (°)
      caoKhungM: null,         // chiều cao khung nâng so với mặt mái (m)
      soHangMoiDay: null,      // số hàng tấm trên 1 dãy khung (để trống = xếp liền)
      khoangCachDayM: null,    // khoảng hở giữa 2 dãy khung (m)
      nhoRaM: null,            // khung nâng nhô ra ngoài mép mái (m)
      mepThap: 'canh-goc',     // mép thấp của tấm trên khung quay về phía cạnh xếp hàng hay phía ngược lại
    };
  }

  function heTruc(P, canhGoc) {
    const n = P.length, k = Math.min(Math.max(canhGoc | 0, 0), n - 1);
    const a = P[k], b = P[(k + 1) % n], L = HH.kc(a, b) || 1;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    let v = [-u[1], u[0]];
    const c = HH.trongTam(P);
    if ((c[0] - a[0]) * v[0] + (c[1] - a[1]) * v[1] < 0) v = [-v[0], -v[1]];
    return {
      sangRieng: (p) => [(p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1], (p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]],
      sangChung: ([x, y]) => [a[0] + u[0] * x + v[0] * y, a[1] + u[1] * x + v[1] * y],
    };
  }

  // Cạnh xếp hàng phải là cạnh ngoài cùng: cả mái nằm về 1 phía của nó (không phải cạnh của góc khuyết).
  const laCanhNgoai = (P, k) => k >= 0 && k < P.length && P.map(heTruc(P, k).sangRieng).every(p => p[1] > -0.05);
  // Hồ sơ có cạnh xếp hàng không hợp lệ (mái được chấm lại thành hình khác): đổi sang cạnh ngoài dài nhất,
  // giữ nguyên chỗ các tấm pin đã đặt. Trả về true nếu có đổi.
  function chuanCanhGoc(mai, xepPin, tinhF) {
    let doi = false, f = tinhF();
    for (const m of mai.mangMai) {
      if (m.diem.length < 3 || !m.xep) continue;
      const P = m.diem.map(f.mang(m)), cu = m.xep.canhGoc | 0;
      if (laCanhNgoai(P, cu)) continue;
      const dai = (i) => HH.kc(P[i], P[(i + 1) % P.length]);
      const moi = P.map((_, i) => i).filter(i => laCanhNgoai(P, i)).sort((a, b) => dai(b) - dai(a))[0];
      if (moi === undefined) continue;
      // Mái dốc: đổi cạnh xếp hàng thì toạ độ mặt bằng dời theo, nên phải tính lại rồi bù phần dời.
      m.xep.canhGoc = moi; doi = true; f = tinhF();
      const P2 = m.diem.map(f.mang(m)), dx = P2[0][0] - P[0][0], dy = P2[0][1] - P[0][1];
      const A = heTruc(P, Math.min(cu, P.length - 1)), B = heTruc(P2, moi), o = A.sangChung([0, 0]), x = A.sangChung([1, 0]);
      const u0 = B.sangRieng(o), u1 = B.sangRieng(x), vuong = Math.abs(u1[1] - u0[1]) > 0.7;
      for (const t of (xepPin ? xepPin.tam : []).filter(t => t.mang === m.id)) {
        const q = A.sangChung([t.u, t.v]);
        [t.u, t.v] = B.sangRieng([q[0] + dx, q[1] + dy]);
        if (vuong) t.huong = t.huong === 'doc' ? 'ngang' : 'doc';
      }
    }
    return doi;
  }

  // Góc làm tấm "ngắn lại" khi nhìn từ trên xuống: áp mái → độ dốc mái; khung nâng → góc nghiêng khung.
  function gocChieu(mang) {
    if (mang.xep.kieuLap === 'khung-nang') return SO(mang.xep.gocNghieng) ? mang.xep.gocNghieng : null;
    return SO(mang.doDocDo) ? mang.doDocDo : 0;
  }

  // Kích thước tấm trên mặt bằng: wu theo trục u, dv theo trục v.
  function kichThuoc(mang, huong, tp) {
    const dai = tp.daiMm / 1000, rong = tp.rongMm / 1000;
    const c = Math.cos((gocChieu(mang) || 0) * Math.PI / 180);
    return huong === 'doc' ? { wu: rong, dv: dai * c } : { wu: dai, dv: rong * c };
  }

  // Khoảng chừa mép thực dùng. Khung nâng có nhập "nhô ra ngoài mép" (nhoRaM) → tấm được vượt mép mái
  // tối đa đúng bằng nhoRaM (chừa mép âm); không nhập thì chừa mép như mái thường.
  const chuaMep = (mang, cfg) => {
    if (mang.xep && mang.xep.kieuLap === 'khung-nang' && SO(mang.xep.nhoRaM) && mang.xep.nhoRaM > 0) return -mang.xep.nhoRaM;
    return mang.loai === 'ton' ? cfg.chuaMepMaiTonM : cfg.chuaMepMaiBeTongM;
  };

  // Vật cản có chặn tấm của mảng này không: khung nâng cao hơn vật cản thì không chặn.
  function laVatCanChan(mang, vc) {
    if (mang.xep.kieuLap !== 'khung-nang') return true;
    return !(SO(vc.caoM) && SO(mang.xep.caoKhungM) && vc.caoM < mang.xep.caoKhungM);
  }

  // Dựng sẵn dữ liệu hình học cho từng mảng (đổi hết ra mét).
  function nguCanh(mai, f) {
    // Mỗi mảng dùng phép đổi riêng (f.mang): mái cao thấp khác nhau có tỉ lệ khác nhau trên ảnh.
    // Vật cản thuộc mảng nào thì xét ngay trên ảnh, không xét sau khi đổi ra mét.
    const dsVC = mai.vatCan.filter(v => v.diem.length >= 3);
    return mai.mangMai.filter(m => m.diem.length >= 3 && m.xep).map(mang => {
      const fm = f.mang(mang), P = mang.diem.map(fm), H = heTruc(P, mang.xep.canhGoc);
      // Nhà cao chỉ áp sát mép mái thì không chặn chỗ đặt tấm (đã có khoảng chừa mép); đè lên mái mới chặn.
      const lienQuan = dsVC.filter(v => v.loai === 'nha-cao' ? HH.chongNhau(HH.thuVao(v.diem.map(fm), 0.03), P) : HH.chongNhau(v.diem, mang.diem)).map(v => ({ vc: v, P: v.diem.map(fm) }));
      return {
        mang, P, H, L: P.map(H.sangRieng),
        chan: lienQuan.filter(o => laVatCanChan(mang, o.vc)).map(o => o.P.map(H.sangRieng)),
        vatCanChan: lienQuan.filter(o => laVatCanChan(mang, o.vc)).map(o => o.vc.id),
      };
    });
  }

  function daGiacTam(nc, tam, tp, them = 0) {
    const { wu, dv } = kichThuoc(nc.mang, tam.huong, tp);
    return HH.hinhChuNhat(tam.u, tam.v, wu, dv, them);
  }
  // Vùng được đặt tấm: chừa mép dương → nới tấm ra rồi đặt trong mái; chừa mép âm (khung nhô ra) → nới mái ra ngoài.
  function vungDat(nc, mep) {
    return mep < 0 ? { L: HH.thuVao(nc.L, mep), them: 0 } : { L: nc.L, them: mep };
  }
  const daGiacTamChung = (nc, tam, tp, them = 0) => daGiacTam(nc, tam, tp, them).map(nc.H.sangChung);

  // Tự xếp tối đa cho 1 mảng: xếp theo hàng song song cạnh xếp hàng, mỗi hàng đặt tấm từ trái qua phải
  // ở vị trí hợp lệ đầu tiên; thử 8 vị trí bắt đầu hàng khác nhau, lấy cách được nhiều tấm nhất.
  function tuXep(nc, cfg, tp) {
    const x = nc.mang.xep, huong = x.huong;
    const { wu, dv } = kichThuoc(nc.mang, huong, tp);
    const gap = cfg.khoangHoGiuaTamM, mep = chuaMep(nc.mang, cfg), cvc = cfg.chuaVatCanM;
    const us = nc.L.map(p => p[0]), vs = nc.L.map(p => p[1]);
    const umin = Math.min(...us), umax = Math.max(...us), vmin = Math.min(...vs), vmax = Math.max(...vs);
    const nhom = x.soHangMoiDay > 0 ? x.soHangMoiDay : Infinity;
    const khe = x.khoangCachDayM > 0 ? x.khoangCachDayM : 0;
    const vd = vungDat(nc, mep - 0.001); // nới 1 mm để tấm nằm đúng sát đường chừa mép vẫn tính là hợp lệ
    const hopLe = (u, v) => HH.namTronTrong(HH.hinhChuNhat(u, v, wu, dv, vd.them), vd.L) &&
      !nc.chan.some(O => HH.chongNhau(HH.hinhChuNhat(u, v, wu, dv, cvc), O));
    const BUOC = 0.02;
    let tot = [];
    for (let t = 0; t < 8; t++) {
      const kq = [];
      for (let r = 0; ; r++) {
        const v = vmin + mep + dv / 2 + t * (dv + gap) / 8 + r * (dv + gap) + (nhom < Infinity ? Math.floor(r / nhom) * khe : 0);
        if (v + dv / 2 > vmax - mep) break;   // mep âm (khung nhô ra) → được vượt mép
        let u = umin + mep + wu / 2;
        while (u + wu / 2 <= umax - mep) {
          if (hopLe(u, v)) { kq.push({ u, v }); u += wu + gap; } else u += BUOC;
        }
      }
      if (kq.length > tot.length) tot = kq;
    }
    const lam = (n) => Math.round(n * 1000) / 1000;
    return tot.map(p => ({ id: TI.taoId('tam'), mang: nc.mang.id, u: lam(p.u), v: lam(p.v), huong }));
  }

  // Bộ kiểm tra nhanh 1 vị trí (u, v) cho 1 tấm, có tính khe hở với các tấm còn lại của mảng.
  function boThu(nc, huong, dsTam, boId, cfg, tp) {
    const { wu, dv } = kichThuoc(nc.mang, huong, tp), vd = vungDat(nc, chuaMep(nc.mang, cfg) - SAI_SO);
    const khe = cfg.khoangHoGiuaTamM - SAI_SO;
    const khac = dsTam.filter(t => t.mang === nc.mang.id && t.id !== boId).map(t => ({ u: t.u, v: t.v, ...kichThuoc(nc.mang, t.huong, tp) }));
    const chamTam = (u, v) => khac.some(k => Math.abs(u - k.u) < (wu + k.wu) / 2 + khe && Math.abs(v - k.v) < (dv + k.dv) / 2 + khe);
    const vua = (u, v) => !chamTam(u, v) && HH.namTronTrong(HH.hinhChuNhat(u, v, wu, dv, vd.them), vd.L) &&
      !nc.chan.some(O => HH.chongNhau(HH.hinhChuNhat(u, v, wu, dv, cfg.chuaVatCanM - SAI_SO), O));
    return { vua, khac, wu, dv };
  }

  // Tấm đang đặt không vừa: tìm quãng dời ngắn nhất để vừa, tối đa xa (m). Trả về { du, dv } hoặc null.
  function dichChoVua(nc, tam, dsTam, cfg, tp, xa = 0.6) {
    const { vua, khac, wu, dv } = boThu(nc, tam.huong, dsTam, tam.id, cfg, tp), B = 0.05, n = Math.round(xa / B), ds = [];
    if (vua(tam.u, tam.v)) return { du: 0, dv: 0 };
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i, j) <= n) ds.push([i * B, j * B]);
    // Thêm các vị trí sát khít: sát mép mái, sát vật cản, sát tấm bên cạnh (chỗ vừa đúng 1 tấm thì lưới 5 cm dò không trúng).
    const mep = chuaMep(nc.mang, cfg), khe = cfg.khoangHoGiuaTamM, cvc = cfg.chuaVatCanM;
    const khit = (truc, goc, nua) => {
      const x = [goc];
      for (const p of nc.L) x.push(p[truc] + mep + nua, p[truc] - mep - nua);
      for (const O of nc.chan) { const c = O.map(p => p[truc]); x.push(Math.max(...c) + cvc + nua, Math.min(...c) - cvc - nua); }
      for (const k of khac) { const c = truc ? k.v : k.u, w = (truc ? k.dv : k.wu) / 2 + khe + nua; x.push(c, c + w, c - w); }
      return [...new Set(x.map(v => Math.round((v - goc) * 1e4) / 1e4))].filter(v => Math.abs(v) <= xa);
    };
    const U = khit(0, tam.u, wu / 2), V = khit(1, tam.v, dv / 2);
    for (const a of U) for (const b of V) ds.push([a, b]);
    ds.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    const t = ds.find(([a, b]) => vua(tam.u + a, tam.v + b));
    if (!t) return null;
    let [a, b] = t;            // rút ngắn dần tới từng cm
    for (let k = 0; k < 2; k++) {
      while (Math.abs(a) > 0.004) { const x = a - Math.sign(a) * Math.min(0.01, Math.abs(a)); if (!vua(tam.u + x, tam.v + b)) break; a = x; }
      while (Math.abs(b) > 0.004) { const y = b - Math.sign(b) * Math.min(0.01, Math.abs(b)); if (!vua(tam.u + a, tam.v + y)) break; b = y; }
    }
    return { du: a, dv: b };
  }

  // Tìm chỗ trống cho 1 tấm nữa: ưu tiên thẳng hàng cạnh tấm đã có, rồi tới bất kỳ chỗ nào còn vừa.
  function timCho(nc, dsTam, cfg, tp, huong) {
    const { vua, khac, wu, dv } = boThu(nc, huong, dsTam, null, cfg, tp), khe = cfg.khoangHoGiuaTamM, lam = (x) => Math.round(x * 1000) / 1000;
    const tam = (u, v) => ({ id: TI.taoId('tam'), mang: nc.mang.id, u: lam(u), v: lam(v), huong });
    // Trước hết dùng lại các vị trí của cách tự xếp (đúng hàng, đúng khoảng hở giữa các dãy khung).
    const san = huong === nc.mang.xep.huong ? tuXep(nc, cfg, tp).find(t => vua(t.u, t.v)) : null;
    if (san) return san;
    const ke = [];
    for (const k of khac) {
      const x = (wu + k.wu) / 2 + khe, y = (dv + k.dv) / 2 + khe;
      ke.push([k.u + x, k.v], [k.u - x, k.v], [k.u, k.v + y], [k.u, k.v - y]);
    }
    const a = ke.filter(p => vua(...p)).sort((p, q) => p[1] - q[1] || p[0] - q[0])[0];
    if (a) return tam(...a);
    const us = nc.L.map(p => p[0]), vs = nc.L.map(p => p[1]), m = Math.max(0, -chuaMep(nc.mang, cfg)), B = 0.04;
    for (let v = Math.min(...vs) - m + dv / 2; v <= Math.max(...vs) + m - dv / 2 + 1e-6; v += B)
      for (let u = Math.min(...us) - m + wu / 2; u <= Math.max(...us) + m - wu / 2 + 1e-6; u += B) if (vua(u, v)) return tam(u, v);
    return null;
  }

  // Kiểm tra từng tấm: trả về Map id → danh sách lỗi.
  function kiemTra(dsNC, dsTam, cfg, tp) {
    const loi = new Map();
    const them = (id, ly) => { if (!loi.has(id)) loi.set(id, []); if (!loi.get(id).includes(ly)) loi.get(id).push(ly); };
    const theoMang = new Map(dsNC.map(nc => [nc.mang.id, nc]));
    const hinh = [];
    for (const tam of dsTam) {
      const nc = theoMang.get(tam.mang);
      if (!nc) { them(tam.id, 'mảng mái đã bị xóa'); continue; }
      const mep = chuaMep(nc.mang, cfg);
      const vd = vungDat(nc, mep - SAI_SO);
      if (!HH.namTronTrong(daGiacTam(nc, tam, tp, vd.them), vd.L)) them(tam.id, 'vượt khoảng chừa mép');
      const R = daGiacTam(nc, tam, tp, cfg.chuaVatCanM - SAI_SO);
      if (nc.chan.some(O => HH.chongNhau(R, O))) them(tam.id, 'đè hoặc quá gần vật cản');
      hinh.push({ id: tam.id, mang: tam.mang, P: daGiacTamChung(nc, tam, tp, Math.max(-0.001, cfg.khoangHoGiuaTamM / 2 - SAI_SO)) });
    }
    for (let i = 0; i < hinh.length; i++) {
      for (let j = i + 1; j < hinh.length; j++) {
        if (hinh[i].mang === hinh[j].mang && HH.chongNhau(hinh[i].P, hinh[j].P)) { them(hinh[i].id, 'chồng hoặc quá sát tấm khác'); them(hinh[j].id, 'chồng hoặc quá sát tấm khác'); }
      }
    }
    return loi;
  }

  return { SO, laCanhNgoai, chuanCanhGoc, caiDatMacDinh, nguCanh, kichThuoc, gocChieu, chuaMep, laVatCanChan, daGiacTamChung, tuXep, kiemTra, dichChoVua, timCho, canhDaiNhat, heTruc };
})();
