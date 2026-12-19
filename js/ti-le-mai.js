// Đổi điểm trên ảnh ra mét từ số đo gõ trên các cạnh mái (không có giao diện, để dễ kiểm tra).
// Mỗi mảng mái có mang.canh[i] = chiều dài đo bằng thước của cạnh từ góc i tới góc i + 1 (null = chưa đo).
//   - Mái 4 góc, đo 2 cạnh kề nhau: coi là hình chữ nhật, "nắn" ảnh về nhìn thẳng. Đúng cả khi ảnh chụp chéo.
//   - Mái 4 góc, đo 1 cạnh: chỉ dùng được khi ảnh chụp gần thẳng xuống.
//   - Mái nhiều góc: lấy tỉ lệ chung theo các cạnh đã đo.
// Kết quả là toạ độ MẶT BẰNG (nhìn từ trên xuống). Thước đo trên mặt mái dốc nên chiều dốc được nhân cos(độ dốc).
const TiLeMai = (() => {
  const SO = (x) => typeof x === 'number' && isFinite(x);
  const LECH_MAC_DINH = 3;   // % – dùng khi Cài đặt chưa có ngưỡng
  const canhCua = (m, i) => (m.canh && SO(m.canh[i]) && m.canh[i] > 0 ? m.canh[i] : null);
  const so = (x) => TI.soVN(x, 2);

  // ---------- Hình dạng ----------
  const goc = (d, i) => {   // góc trong tại đỉnh i (độ)
    const n = d.length, a = d[(i - 1 + n) % n], b = d[i], c = d[(i + 1) % n];
    const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]];
    const m = Math.hypot(...u) * Math.hypot(...v);
    return m ? Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / m))) * 180 / Math.PI : 0;
  };
  function tuCat(d) {
    const n = d.length;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (HH.catNhau(d[i], d[i + 1], d[j], d[(j + 1) % n])) return true;
    }
    return false;
  }
  // 4 góc chấm lộn thứ tự → xếp lại thành vòng quanh mái.
  function xepVong(d) {
    if (d.length !== 4 || !tuCat(d)) return d;
    const c = HH.trongTam(d);
    return [...d].sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0]));
  }
  // Hình 4 góc có thể là ảnh chụp của 1 hình chữ nhật không (lồi, không góc nào bẹt hoặc nhọn quá).
  function tuGiacTot(d) {
    if (d.length !== 4 || tuCat(d)) return false;
    let dau = 0;
    for (let i = 0; i < 4; i++) {
      const a = d[i], b = d[(i + 1) % 4], c = d[(i + 2) % 4];
      const t = Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]));
      if (!t || (dau && t !== dau)) return false;
      dau = t;
    }
    return d.every((_, i) => goc(d, i) > 15 && goc(d, i) < 165);
  }
  function gocHong(d) {     // đỉnh đáng ngờ nhất, để chỉ cho người dùng
    let k = 0;
    d.forEach((_, i) => { if (Math.abs(goc(d, i) - 90) > Math.abs(goc(d, k) - 90)) k = i; });
    return k;
  }
  function chupCheo(d) {    // mái hình chữ nhật mà trên ảnh méo rõ → ảnh chụp chéo
    const L = d.map((a, i) => HH.kc(a, d[(i + 1) % 4]));
    const tl = (a, b) => Math.max(a, b) / Math.max(Math.min(a, b), 1e-6);
    return d.some((_, i) => Math.abs(goc(d, i) - 90) > 8) || tl(L[0], L[2]) > 1.1 || tl(L[1], L[3]) > 1.1;
  }

  function nanChuNhat(d, A, B) {
    const dich = HH.dienTichCoDau(d) >= 0 ? [[0, 0], [A, 0], [A, B], [0, B]] : [[A, 0], [0, 0], [0, B], [A, B]];
    const H = HH.timMaTranNan(d, dich);
    return H ? (p) => HH.apMaTran(H, p) : null;
  }

  const cosDoc = (m) => Math.cos((SO(m.doDocDo) ? m.doDocDo : 0) * Math.PI / 180);
  function trucCua(m, P) {
    const k = m.xep && SO(m.xep.canhGoc) && m.xep.canhGoc < P.length ? m.xep.canhGoc : XepPin.canhDaiNhat(P);
    return XepPin.heTruc(P, k);
  }
  // Số đo trên mặt mái dốc → mặt bằng: co lại theo chiều dốc (vuông góc cạnh thấp).
  function epMatBang(m, g) {
    const c = cosDoc(m);
    if (c > 0.9999) return g;
    const T = trucCua(m, m.diem.map(g));
    return (p) => { const [u, v] = T.sangRieng(g(p)); return T.sangChung([u, v * c]); };
  }
  // Chiều dài trên mặt mái (số sẽ đọc được trên thước) giữa 2 điểm ảnh.
  function doDaiThat(m, f, a, b) {
    const c = cosDoc(m);
    if (c > 0.9999) return HH.kc(f(a), f(b));
    const T = trucCua(m, m.diem.map(f)), x = T.sangRieng(f(a)), y = T.sangRieng(f(b));
    return Math.hypot(y[0] - x[0], (y[1] - x[1]) / c);
  }

  // ---------- Mái nhiều góc, các góc đều vuông (chữ L, khuyết ban công…) ----------
  // Hai họ cạnh vuông góc nhau (chẵn, lẻ). Nắn ảnh theo 2 cặp đường xa nhau nhất, rồi tìm tỉ lệ từng chiều
  // theo số đo. Cộng các cạnh cùng chiều để kiểm tra mái có khép kín không và chỉ ra cạnh đáng nghi.
  // Trả về null (không phải mái vuông góc) | { thieuTruc } | { f, canhBao, khop, nghi }.
  function giaiVuong(m, nguong) {
    const d = m.diem, n = d.length;
    if (n < 6 || n % 2) return null;
    const ke = (i) => [d[i], d[(i + 1) % n]], dau = Math.sign(HH.dienTichCoDau(d));
    let vong = 0;
    for (let i = 0; i < n; i++) {
      const [a, b] = ke(i), c = d[(i + 2) % n];
      vong += dau * Math.sign((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]));
    }
    if (vong !== 4) return null;
    const hoc = (t) => d.map((_, i) => i).filter(i => i % 2 === t);
    const cap = (t) => {
      const px = (i) => HH.kc(...ke(i)), ds = hoc(t).sort((a, b) => px(b) - px(a)), [p, q] = ke(ds[0]);
      const xa = (i) => { const [a, b] = ke(i), g = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        return Math.abs((q[0] - p[0]) * (g[1] - p[1]) - (q[1] - p[1]) * (g[0] - p[0])) / px(ds[0]) * Math.sqrt(px(i)); };
      return [ds[0], ds.slice(1).sort((a, b) => xa(b) - xa(a))[0]];
    };
    const giao = (i, j) => {
      const [a, b] = ke(i), [c, e] = ke(j), r = [b[0] - a[0], b[1] - a[1]], s = [e[0] - c[0], e[1] - c[1]];
      const x = r[0] * s[1] - r[1] * s[0];
      if (Math.abs(x) < 1e-9) return null;
      const k = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / x;
      return [a[0] + r[0] * k, a[1] + r[1] * k];
    };
    const [A, B] = cap(0), [C, D] = cap(1), Q = [giao(A, C), giao(A, D), giao(B, D), giao(B, C)];
    if (Q.some(q => !q) || !tuGiacTot(Q)) return null;
    const g = nanChuNhat(Q, 1, 1); if (!g) return null;
    const q = d.map(g), buoc = q.map((p, i) => [q[(i + 1) % n][0] - p[0], q[(i + 1) % n][1] - p[1]]);
    const L = (i) => canhCua(m, i), l = (i) => Math.abs(buoc[i][i % 2]), s = (i) => Math.sign(buoc[i][i % 2]);

    const kq = { canhBao: [], khop: '', nghi: null }, dai = [], k = [];
    for (const t of [0, 1]) {
      const ds = hoc(t), da = ds.filter(L);
      if (!da.length) return { thieuTruc: true };
      const tiLe = (so) => ds.reduce((x, i) => x + (so(i) || 0) * l(i), 0) / ds.reduce((x, i) => x + (so(i) ? l(i) ** 2 : 0), 0);
      let so2 = L;
      if (da.length === ds.length) {
        const di = ds.filter(i => s(i) > 0).reduce((x, i) => x + L(i), 0), ve = ds.filter(i => s(i) < 0).reduce((x, i) => x + L(i), 0);
        const lech = Math.abs(di - ve) / Math.max(di, ve) * 100;
        if (lech > nguong) {
          // Thử coi từng cạnh là gõ sai: cạnh nào sửa cho khép kín mà khớp ảnh nhất là cạnh đáng nghi.
          const thu = ds.map(i => {
            const can = L(i) - s(i) * (di - ve), so = (j) => (j === i ? can : L(j));
            if (!(can > 0.1)) return null;
            const kk = tiLe(so);
            return { i, so, sai: ds.reduce((x, j) => x + (so(j) - kk * l(j)) ** 2, 0) };
          }).filter(Boolean).sort((a, b) => a.sai - b.sai);
          let chu = `Các cạnh không khép kín: một phía cộng lại ${so(Math.min(di, ve))} m, phía đối diện ${so(Math.max(di, ve))} m, lệch ${so(Math.abs(di - ve))} m.`;
          if (thu.length && (thu.length < 2 || thu[1].sai > thu[0].sai * 1.4)) {
            const i = thu[0].i, kk = tiLe((j) => (j === i ? null : L(j)));
            so2 = thu[0].so; kq.nghi = i;
            chu += ` Đo lại cạnh ${so(L(i))} m trước: trên ảnh cạnh này khoảng ${TI.soVN(kk * l(i), 1)} m.`;
          }
          kq.canhBao.push(chu);
        } else kq.khop = `Cộng các cạnh thấy khép kín, lệch ${TI.soVN(lech, 1)}%.`;
      }
      k[t] = tiLe(so2);
      for (const i of ds) dai[i] = so2(i) || l(i) * k[t];
      // Chia phần lẻ còn lại vào các cạnh chưa đo (hoặc mọi cạnh) để hình khép kín.
      const du = ds.reduce((x, i) => x + s(i) * dai[i], 0), chua = ds.filter(i => !so2(i)), tongChua = chua.reduce((x, i) => x + dai[i], 0);
      const chia = tongChua > Math.abs(du) * 2 ? chua : ds, tong = chia.reduce((x, i) => x + dai[i], 0);
      for (const i of chia) dai[i] -= s(i) * du * dai[i] / tong;
    }
    // Cạnh nào nắn xong mà vẫn xiên nhiều → không phải mái vuông góc.
    if (buoc.some((b, i) => { const c = Math.abs(b[1 - i % 2]) * k[1 - i % 2]; return c > 0.35 * dai[i] && c > 0.5; })) return null;
    if (kq.canhBao.length) kq.khop = '';

    const P = [[0, 0]];
    for (let i = 0; i < n - 1; i++) { const p = [...P[i]]; p[i % 2] += s(i) * dai[i]; P.push(p); }
    const anh = q.map(p => [p[0] * k[0], p[1] * k[1]]), c1 = HH.trongTam(P), c2 = HH.trongTam(anh);
    const dung = P.map(p => [p[0] - c1[0] + c2[0], p[1] - c1[1] + c2[1]]), goc = d.map(p => [...p]);
    // Đúng góc mái thì lấy theo số đo; chỗ khác (vật cản) lấy theo ảnh đã nắn.
    kq.f = (p) => {
      const i = goc.findIndex(x => x[0] === p[0] && x[1] === p[1]);
      if (i >= 0) return dung[i];
      const x = g(p); return [x[0] * k[0], x[1] * k[1]];
    };
    return kq;
  }

  // ---------- Giải từng mảng ----------
  // nen: phép đổi của mái khác đã đo (hoặc null). Trả về { f, ma, chu, canhBao }.
  function giaiMang(m, nen, nguong) {
    const d = m.diem, n = d.length, kq = { f: null, ma: '', chu: '', canhBao: [], rieng: false };
    const daDo = d.map((_, i) => i).filter(i => canhCua(m, i));
    if (n < 3) { kq.ma = 'chua-ve'; kq.chu = 'Chấm các góc mái trên ảnh.'; return kq; }
    if (tuCat(d) || (n === 4 && !tuGiacTot(d))) {
      kq.ma = 'goc-lech'; kq.gocHong = n === 4 ? gocHong(d) : null;
      kq.chu = n === 4 ? `Góc ${kq.gocHong + 1} đang lệch. Kéo chấm tròn về đúng góc mái.` : 'Các cạnh mái đang cắt chéo nhau. Kéo lại góc bị lệch.';
      return kq;
    }
    if (n === 4) {
      const A = [0, 2].filter(i => canhCua(m, i)), B = [1, 3].filter(i => canhCua(m, i));
      const tb = (ds) => ds.reduce((s, i) => s + canhCua(m, i), 0) / ds.length;
      if (A.length && B.length) {
        const a = tb(A), b = tb(B), g = nanChuNhat(d, a, b);
        if (g) { kq.f = epMatBang(m, g); kq.ma = 'du'; kq.rieng = true; }
        for (const cap of [A, B]) if (cap.length === 2) {
          const x = canhCua(m, cap[0]), y = canhCua(m, cap[1]), lech = Math.abs(x - y) / Math.max(x, y) * 100;
          if (lech > nguong) kq.canhBao.push(`Hai cạnh đối đo ${so(x)} m và ${so(y)} m, lệch ${TI.soVN(lech, 1)}%. Đo lại, hoặc mái không vuông.`);
          else kq.khop = `Hai cạnh đối khớp nhau, lệch ${TI.soVN(lech, 1)}%.`;
        }
        // Gõ nhầm cạnh dài sang cạnh ngắn: tỉ lệ trên ảnh và số đo khác nhau quá nhiều.
        const px = (i) => HH.kc(d[i], d[(i + 1) % 4]);
        const r = (a / b) / ((px(0) + px(2)) / (px(1) + px(3)));
        if (r > 2.2 || r < 1 / 2.2) kq.canhBao.push('Số đo không khớp hình trên ảnh. Xem lại có gõ nhầm cạnh dài với cạnh ngắn không.');
        return kq;
      }
      if (daDo.length && !nen && chupCheo(d)) {
        kq.ma = 'can-canh-ke'; kq.chu = 'Ảnh chụp chéo: gõ thêm số đo của 1 cạnh kề bên.'; return kq;
      }
    }
    if (!daDo.length) {
      if (nen) { kq.f = nen; kq.ma = 'uoc-luong'; kq.chu = 'Đang tính theo mái đã đo. Mái này cao hoặc thấp hơn thì gõ số đo riêng.'; }
      else { kq.ma = 'chua-do'; kq.chu = n === 4 ? 'Gõ số đo bằng thước lên 2 cạnh kề nhau.' : 'Gõ số đo bằng thước lên cạnh dài nhất.'; }
      return kq;
    }
    const vg = n === 4 ? null : giaiVuong(m, nguong);
    if (vg && vg.f) return { ...kq, ...vg, f: epMatBang(m, vg.f), ma: 'du', rieng: true };
    if (vg && !nen) { kq.ma = 'can-truc'; kq.chu = 'Gõ thêm số đo 1 cạnh vuông góc với cạnh vừa đo.'; return kq; }
    // Tỉ lệ chung theo các cạnh đã đo (bình phương nhỏ nhất).
    const goc0 = nen || ((p) => p);
    const l = (i) => doDaiThat(m, goc0, d[i], d[(i + 1) % n]);
    const k = daDo.reduce((s, i) => s + canhCua(m, i) * l(i), 0) / daDo.reduce((s, i) => s + l(i) ** 2, 0);
    const xau = daDo.map(i => ({ i, lech: (l(i) * k / canhCua(m, i) - 1) * 100 })).sort((a, b) => Math.abs(b.lech) - Math.abs(a.lech))[0];
    if (!nen && Math.abs(xau.lech) > 8) {
      kq.ma = 'khong-khop';
      kq.chu = 'Số đo các cạnh không khớp nhau. Nếu ảnh chụp chéo: thêm 1 mảng mái 4 góc, đo 2 cạnh kề nhau của mảng đó.';
      return kq;
    }
    if (Math.abs(xau.lech) > nguong) kq.canhBao.push(`Cạnh đo ${so(canhCua(m, xau.i))} m lệch ${TI.soVN(Math.abs(xau.lech), 1)}% so với các cạnh khác.`);
    else if (daDo.length > 1) kq.khop = `${daDo.length} số đo khớp nhau, lệch tối đa ${TI.soVN(Math.abs(xau.lech), 1)}%.`;
    const c = HH.trongTam(d.map(goc0));
    kq.f = (p) => { const q = goc0(p); return [c[0] + (q[0] - c[0]) * k, c[1] + (q[1] - c[1]) * k]; };
    kq.ma = 'mot-canh'; kq.rieng = true;
    if (!nen && daDo.length === 1) kq.chu = n === 4 ? 'Đúng khi ảnh chụp thẳng xuống. Gõ thêm cạnh kề bên để chắc hơn.' : 'Đúng khi ảnh chụp thẳng xuống. Gõ thêm 1 cạnh để kiểm tra.';
    return kq;
  }

  // Tỉ lệ đặt theo cách cũ (thẻ "Tỉ lệ" trước đây). Hình 4 góc bị lệch thì không dùng, vì cho ra số sai.
  function cachCu(M) {
    if (M.cheDo === 'nan' && M.nan) {
      const { diem: d, canhA: A, canhB: B } = M.nan;
      return d.length === 4 && A > 0 && B > 0 && tuGiacTot(d) ? nanChuNhat(d, A, B) : null;
    }
    if (!M.tiLe) return null;
    const [a, b] = M.tiLe.diem, L = M.tiLe.chieuDaiM;
    if (!b || !(L > 0) || HH.kc(a, b) < 1) return null;
    const k = L / HH.kc(a, b);
    return (p) => [p[0] * k, p[1] * k];
  }

  // Xoay mặt bằng theo bước 90° để cùng chiều với ảnh: bên phải trên ảnh vẫn ở bên phải.
  function cungChieuAnh(m, f) {
    const c = HH.trongTam(m.diem), a = f(c), b = f([c[0] + 1, c[1]]);
    const t = -Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 2)), co = [1, 0, -1, 0][(t % 4 + 4) % 4], si = [0, 1, 0, -1][(t % 4 + 4) % 4];
    return t ? (p) => { const q = f(p); return [q[0] * co - q[1] * si, q[0] * si + q[1] * co]; } : f;
  }

  // Đặt mảng có số đo riêng vào đúng chỗ trên mặt bằng chung: giữ kích thước, chỉ xoay và dời.
  function datVaoChung(m, g, chung, goc) {
    const G = m.diem.map(g), cg = HH.trongTam(G);
    let C = m.diem.map(chung);
    const tl = HH.dienTich(C) / (HH.dienTich(G) || 1);
    if (!C.flat().every(isFinite) || tl < 0.15 || tl > 7) {   // ở quá xa mái đã đo, phép nắn không còn đúng
      const s = Math.sqrt(HH.dienTich(goc.diem.map(chung)) / (HH.dienTich(goc.diem) || 1));
      const a = HH.trongTam(goc.diem), b = HH.trongTam(goc.diem.map(chung));
      C = m.diem.map(p => [b[0] + (p[0] - a[0]) * s, b[1] + (p[1] - a[1]) * s]);
    }
    const cc = HH.trongTam(C);
    let x = 0, y = 0;
    G.forEach((p, i) => {
      const u = [p[0] - cg[0], p[1] - cg[1]], v = [C[i][0] - cc[0], C[i][1] - cc[1]];
      x += u[0] * v[0] + u[1] * v[1]; y += u[0] * v[1] - u[1] * v[0];
    });
    const t = Math.atan2(y, x), co = Math.cos(t), si = Math.sin(t);
    return (p) => { const q = g(p), u = q[0] - cg[0], v = q[1] - cg[1]; return [cc[0] + u * co - v * si, cc[1] + u * si + v * co]; };
  }

  // ---------- Cả mái ----------
  // Trả về { f, theo: Map(id → kết quả từng mảng) }. f(p): điểm ảnh → mét mặt bằng;
  // f.mang(m), f.vatCan(v): phép đổi riêng cho đúng mảng (mái cao thấp khác nhau có tỉ lệ khác nhau trên ảnh).
  function tinh(M, nguong) {
    if (!SO(nguong)) nguong = LECH_MAC_DINH;
    const theo = new Map(), ds = M.mangMai;
    const chinh = ds.find(m => { const k = giaiMang(m, null, nguong); if (k.f) theo.set(m.id, k); return !!k.f; });
    if (chinh) { const k = theo.get(chinh.id); k.f = cungChieuAnh(chinh, k.f); }
    const cu = chinh ? null : cachCu(M);
    const chung = chinh ? theo.get(chinh.id).f : cu;
    for (const m of ds) {
      if (m === chinh) continue;
      const k = giaiMang(m, chung, nguong);
      if (k.f && k.rieng && chung && chinh) k.f = datVaoChung(m, k.f, chung, chinh);
      theo.set(m.id, k);
    }
    if (!chung) return { f: null, theo, cachCu: false };
    const f = (p) => chung(p);
    f.mang = (m) => (theo.get(m.id) && theo.get(m.id).f) || chung;
    f.vatCan = (v) => {
      // Nhà cao đứng cạnh mái: dùng phép đổi của mảng mái nó áp sát để tường trùng đúng mép mái.
      const ke = v.loai === 'nha-cao' && ds.find(x => x.id === v.mang && x.diem.length >= 3);
      if (ke) return f.mang(ke);
      const c = HH.trongTam(v.diem), m = ds.find(x => x.diem.length >= 3 && HH.namTrong(c, x.diem));
      return m ? f.mang(m) : chung;
    };
    return { f, theo, cachCu: !!cu };
  }

  // Phép đổi ngược (mét → điểm ảnh) quanh 1 chỗ trên ảnh.
  function nguoc(f, tam, r) {
    const A = [[-r, -r], [r, -r], [r, r], [-r, r]].map(q => [tam[0] + q[0], tam[1] + q[1]]);
    const H = HH.timMaTranNan(A.map(f), A);
    return H ? (p) => HH.apMaTran(H, p) : null;
  }

  // Hồ sơ cũ: chuyển số đo ở thẻ "Tỉ lệ" / "Đo kiểm tra" sang đúng cạnh mái nếu trùng chỗ.
  function nangCap(M, rongAnh) {
    const gan = Math.max(12, (rongAnh || 1280) * 0.02);
    const gop = (a, b, L) => {
      if (!(L > 0)) return;
      for (const m of M.mangMai) m.diem.forEach((p, i) => {
        const q = m.diem[(i + 1) % m.diem.length];
        const trung = (HH.kc(a, p) < gan && HH.kc(b, q) < gan) || (HH.kc(a, q) < gan && HH.kc(b, p) < gan);
        if (trung && !canhCua(m, i)) m.canh[i] = L;
      });
    };
    for (const m of M.mangMai) if (!Array.isArray(m.canh) || m.canh.length !== m.diem.length) m.canh = m.diem.map((_, i) => canhCua(m, i));
    if (M.tiLe && M.tiLe.diem.length === 2) gop(...M.tiLe.diem, M.tiLe.chieuDaiM);
    if (M.nan && M.nan.diem.length === 4 && tuGiacTot(M.nan.diem)) {
      const d = M.nan.diem;
      gop(d[0], d[1], M.nan.canhA); gop(d[1], d[2], M.nan.canhB);
    }
    for (const k of M.kiemTra || []) if (k.diem.length === 2) gop(...k.diem, k.chieuDaiThatM);
  }

  return { tinh, nangCap, xepVong, tuGiacTot, doDaiThat, cosDoc, nguoc, canhCua };
})();
