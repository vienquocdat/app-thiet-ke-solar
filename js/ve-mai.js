// Giai đoạn 2: vẽ mái trên ảnh drone. Có 3 phần: "Mái nhà", "Vật cản" và "Hướng Bắc".
//   Mái nhà: chấm các góc mái → gõ số đo bằng thước ngay lên cạnh. Tỉ lệ và kiểm tra tự tính (js/ti-le-mai.js).
//   Vật cản: chọn loại → chạm 2 góc đối diện → gõ chiều cao. "Nhà cao" đứng cạnh mái thì tường tự dính vào mép mái.
//   Hướng Bắc: xoay mũi tên trên ảnh hoặc gõ số độ la bàn (dùng để xem bóng đổ, js/bong-do.js).
// Mọi điểm lưu theo toạ độ điểm ảnh (pixel) của ảnh nền; đổi ra mét khi cần.
const ManVeMai = (() => {
  const LOAI_MAI = [['be-tong', 'Bê tông'], ['ton', 'Tôn']];
  const LOAI_VAT_CAN = [['nha-cao', 'Nhà cao'], ['bon-nuoc', 'Bồn nước'], ['gieng-troi', 'Giếng trời'], ['tum', 'Tum'],
    ['anten', 'Cột anten'], ['cay', 'Cây'], ['khac', 'Khác']];
  const MAU = { 'be-tong': '#1f6fbf', ton: '#8e44ad', vatCan: '#e53935', chon: '#12B5C9', nang: '#FFB020', khung: '#0B2A4A' };
  const CONG_CU = [['mai', 'Mái nhà'], ['vat-can', 'Vật cản'], ['huong', 'Hướng Bắc']];
  const CHU = '"Be Vietnam Pro", system-ui, sans-serif';
  const HIT_TUONG_M = 1;    // tường nhà cao cách mép mái trong khoảng này thì tự dính vào
  const COT_ANTEN_M = 0.3;   // ô vuông ký hiệu cho cột anten, chạm 1 lần là đủ

  let hs, luuSau, nguongLech;
  let anh = null, cv, ctx, khungCv, lopO, vungBang, vungCongCu, oGoiY, nutNoi, oTrangThai;
  let view = { s: 1, ox: 0, oy: 0 }, kt = { w: 0, h: 0 }, daPhong = false;
  let congCu = 'mai';
  let chonId = null;        // mảng mái hoặc vật cản đang chọn
  let cham4 = null;         // đang chấm góc mái: { id, nhieuGoc }
  let datVC = null;         // đang đặt vật cản: { loai, goc1 }
  let keo = null;           // điểm đang bị kéo
  let dsO = [];             // các ô số đo nổi trên ảnh: { o, viTri(), i }
  let oHuong = null;         // ô gõ số độ la bàn
  let quanSat = null, henVe = null, idHoSoTruoc = null, kq = null;

  const SO = (x) => typeof x === 'number' && isFinite(x);
  const tenLoai = (ds, ma) => (ds.find(x => x[0] === ma) || [, ''])[1];
  const M = () => hs.mai;
  const dsCua = () => congCu === 'mai' ? M().mangMai : M().vatCan;
  const dangChon = () => dsCua().find(x => x.id === chonId) || null;
  const tenMang = (m) => m.ten || 'Mảng mái';
  const tenVatCan = (v) => v.ten || tenLoai(LOAI_VAT_CAN, v.loai) || 'Vật cản';
  const boDoi = (mai) => TiLeMai.tinh(mai, nguongLech);
  const tinhLai = () => { kq = boDoi(M()); };
  const sang = (m) => kq.theo.get(m.id) || { ma: 'chua-ve', chu: '', canhBao: [] };

  function maiMoi() {
    return { anhNen: null, mangMai: [], vatCan: [], huongBac: null,
      // Tỉ lệ kiểu cũ: giữ lại để hồ sơ tạo trước đây vẫn mở đúng.
      cheDo: 'thang', tiLe: { diem: [], chieuDaiM: null }, nan: { diem: [], canhA: null, canhB: null }, kiemTra: [] };
  }

  // ---------- Khởi tạo màn hình ----------
  async function ve(v, hoSo, hamLuu) {
    hs = hoSo; luuSau = hamLuu;
    if (!hs.mai) hs.mai = maiMoi();
    nguongLech = await DuLieu.giaTri('cau-hinh', 'nguongLechDoPhanTram');
    keo = null; anh = null; cham4 = null; datVC = null; daPhong = false; kq = null;
    if (hs.id !== idHoSoTruoc) { congCu = 'mai'; chonId = null; idHoSoTruoc = hs.id; }
    if (quanSat) quanSat.disconnect();

    // Tự chọn ảnh nền nếu chưa có: ưu tiên ảnh drone chụp thẳng.
    const dsAnh = hs.hienTrang.anh;
    if (!M().anhNen && dsAnh.length) {
      M().anhNen = (dsAnh.find(a => a.loai === 'drone-thang') || dsAnh.find(a => a.loai === 'drone-cheo') || dsAnh[0]).id;
      luuSau();
    }

    cv = TI.el('canvas', { 'aria-label': 'Ảnh mái để chấm góc' });
    ctx = cv.getContext('2d');
    oGoiY = TI.el('div', { class: 'goi-y-ve', role: 'status' });
    lopO = TI.el('div', { class: 'lop-so-do' });
    nutNoi = TI.el('div', { class: 'nut-noi-trai' });
    const nutTron = (ten, icon, viec) => TI.el('button', { type: 'button', 'aria-label': ten, title: ten, onclick: viec }, Icon(icon, { co: 22 }));
    khungCv = TI.el('div', { class: 'khung-ve' }, cv, lopO, oGoiY,
      TI.el('div', { class: 'nut-noi' },
        nutTron('Phóng to', 'plus', () => phong(1.4)), nutTron('Thu nhỏ', 'minus', () => phong(1 / 1.4)),
        nutTron('Xem cả ảnh', 'maximize', () => { vuaKhung(); veLai(); })),
      nutNoi);
    vungBang = TI.el('div', { class: 'bang-ve' });
    vungCongCu = TI.el('div', { class: 'cong-cu-ve' });

    v.replaceChildren(BoCucVe.dung({ tren: veChonAnh(), khung: khungCv, congCu: vungCongCu, ben: vungBang }));
    ganSuKien();
    quanSat = new ResizeObserver(() => doiCo());
    quanSat.observe(khungCv);
    await napAnh();
    TiLeMai.nangCap(M(), anh && anh.naturalWidth);
    if (congCu === 'mai') {
      const ds = M().mangMai;
      if (!ds.find(m => m.id === chonId)) chonId = ds.length ? ds[0].id : null;
      if (anh && !ds.some(m => m.diem.length >= 3)) batDauCham(ds[0]);   // chưa có mái: cho chấm luôn
    }
    veHet();
  }

  function veChonAnh() {
    const dsAnh = hs.hienTrang.anh;
    const oFile = TI.el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
      const f = e.target.files[0]; e.target.value = '';
      if (!f || !xacNhanDoiAnh()) return;
      const a = await HoSo.themAnh(hs.id, f);
      hs.hienTrang.anh.push({ id: a.id, loai: 'drone-thang', ghiChu: 'Ảnh vẽ mái' });
      datAnhNen(a.id);
    } });
    const chonAnh = TI.el('select', { 'aria-label': 'Ảnh mái đang dùng', onchange: (e) => {
      if (!xacNhanDoiAnh()) { e.target.value = M().anhNen || ''; return; }
      datAnhNen(e.target.value);
    } },
      TI.el('option', { value: '' }, dsAnh.length ? 'Chọn ảnh mái' : 'Hồ sơ chưa có ảnh'),
      ...dsAnh.map((a, i) => TI.el('option', { value: a.id, selected: a.id === M().anhNen },
        `Ảnh ${i + 1}: ${tenLoai(ManHoSo.LOAI_ANH, a.loai)}${a.ghiChu ? ' – ' + a.ghiChu : ''}`)));
    return TI.el('div', { class: 'hang-anh-nen' }, chonAnh,
      TI.el('button', { type: 'button', class: 'nut nho', onclick: () => oFile.click() }, ...Icon.chu('upload', 'Tải ảnh')), oFile);
  }

  function xacNhanDoiAnh() {
    return !(M().mangMai.length || M().vatCan.length) || confirm('Đổi ảnh sẽ xóa các mảng mái và vật cản đã vẽ trên ảnh này. Đổi ảnh?');
  }
  function datAnhNen(id) {
    hs.mai = { ...maiMoi(), anhNen: id || null };
    chonId = null;
    luuSau();
    App.dieuHuong();
  }

  async function napAnh() {
    const ban = M().anhNen ? await LuuTru.lay('anh', M().anhNen) : null;
    if (!ban) return;
    anh = await new Promise((ok, loi) => { const i = new Image(); i.onload = () => ok(i); i.onerror = loi; i.src = ban.dataURL; });
    vuaKhung();
  }

  // ---------- Khung nhìn ----------
  function doiCo() {
    const r = khungCv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    kt = { w: r.width, h: r.height };
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    if (!daPhong) nhinVua();
    veNgay();
  }
  const tiLeVua = () => Math.min(kt.w / anh.naturalWidth, kt.h / anh.naturalHeight);
  function vuaKhung() {
    daPhong = false;
    if (!anh || !kt.w) return;
    const s = tiLeVua();
    view = { s, ox: (kt.w - anh.naturalWidth * s) / 2, oy: (kt.h - anh.naturalHeight * s) / 2 };
  }
  // Mái đang chọn đã chấm xong thì nhìn gần vào mái đó, chừa chỗ cho các ô số đo.
  function nhinVua() {
    const m = congCu === 'mai' && !cham4 ? dangChon() : null;
    if (!anh || !kt.w || !m || m.diem.length < 3) { vuaKhung(); return; }
    const xs = m.diem.map(p => p[0]), ys = m.diem.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const s = Math.max(tiLeVua(), Math.min((kt.w - 110) / (x1 - x0 || 1), (kt.h - 210) / (y1 - y0 || 1), tiLeVua() * 4));
    view = { s, ox: kt.w / 2 - (x0 + x1) / 2 * s, oy: kt.h / 2 - (y0 + y1) / 2 * s };
  }
  function phong(heSo, tam = [kt.w / 2, kt.h / 2]) {
    if (!anh) return;
    daPhong = true;
    const s = gioiHanS(view.s * heSo), ix = (tam[0] - view.ox) / view.s, iy = (tam[1] - view.oy) / view.s;
    view = { s, ox: tam[0] - ix * s, oy: tam[1] - iy * s };
    veLai();
  }
  const gioiHanS = (s) => anh ? Math.max(tiLeVua() * 0.5, Math.min(s, 12)) : s;

  // ---------- Việc chính ----------
  function batDauCham(m) {
    if (!m) {
      m = { id: TI.taoId('mai'), ten: `Mảng ${M().mangMai.length + 1}`, loai: 'be-tong', doDocDo: 0, diem: [], canh: [] };
      M().mangMai.push(m);
    }
    m.diem = []; m.canh = [];
    chonId = m.id; cham4 = { id: m.id, nhieuGoc: false };
  }
  function xongCham() {
    const m = dangChon(); if (!m) return;
    m.diem = TiLeMai.xepVong(m.diem);
    m.canh = m.diem.map(() => null);
    cham4 = null; daPhong = false;
    luuSau(); nhinVua(); veHet();
  }
  function boCham() {       // thôi chấm: mảng chưa đủ góc thì bỏ đi
    if (!cham4) return;
    M().mangMai = M().mangMai.filter(m => m.diem.length >= 3 || m.id !== cham4.id);
    cham4 = null; chonId = M().mangMai.length ? M().mangMai[0].id : null;
  }
  function chonCongCu(ma) {
    if (ma === congCu) return;
    boCham(); datVC = null; congCu = ma;
    chonId = ma === 'mai' && M().mangMai.length ? M().mangMai[0].id : null;
    if (ma === 'mai' && anh && !M().mangMai.length) batDauCham();
    luuSau(); veHet();
  }
  const coTiLe = () => !!kq.f;

  // Hình chữ nhật có 2 góc đối diện là a, b (điểm ảnh), các cạnh song song với mái chứa nó.
  function hopTheoMai(a, b, m) {
    const f = m ? kq.f.mang(m) : kq.f, P = m ? m.diem.map(f) : [[0, 0], [1, 0]];
    const L = HH.kc(P[0], P[1]) || 1, u = [(P[1][0] - P[0][0]) / L, (P[1][1] - P[0][1]) / L];
    const sangU = (p) => { const q = f(p); return [q[0] * u[0] + q[1] * u[1], -q[0] * u[1] + q[1] * u[0]]; };
    const A = sangU(a), B = sangU(b), ve0 = TiLeMai.nguoc(f, a, 40);
    const veAnh = (x, y) => ve0([x * u[0] - y * u[1], x * u[1] + y * u[0]]);
    return { A, B, veAnh, sangU, diem: [a, veAnh(B[0], A[1]), b, veAnh(A[0], B[1])] };
  }
  const mangChua = (p) => M().mangMai.find(m => m.diem.length >= 3 && HH.namTrong(p, m.diem)) || null;

  // Mảng mái gần 1 chỗ trên ảnh nhất (dùng cho nhà cao đứng ngoài mái).
  function mangGan(p) {
    const trong = mangChua(p); if (trong) return trong;
    const xa = (m) => Math.min(...m.diem.map((a, i) => HH.kcDenDoan(p, a, m.diem[(i + 1) % m.diem.length])));
    return M().mangMai.filter(m => m.diem.length >= 3 && sang(m).f).sort((a, b) => xa(a) - xa(b))[0] || null;
  }
  const mangCua = (v) => (v.loai === 'nha-cao' && M().mangMai.find(m => m.id === v.mang && m.diem.length >= 3)) || mangChua(HH.trongTam(v.diem));
  // Các cạnh tường của nhà cao nằm gần mép mái: [{ truc, phia, lech }] (lech = quãng phải dời để trùng mép mái).
  function tuongSat(h, m) {
    const P = m.diem.map(h.sangU), n = P.length, kqS = [];
    const lo = [0, 1].map(t => Math.min(h.A[t], h.B[t])), hi = [0, 1].map(t => Math.max(h.A[t], h.B[t]));
    for (const t of [0, 1]) for (const phia of [0, 1]) {
      const x = phia ? hi[t] : lo[t], k = 1 - t;
      let tot = null;
      for (let i = 0; i < n; i++) {
        const a = P[i], b = P[(i + 1) % n], dai = Math.abs(b[k] - a[k]);
        if (dai < 0.3 || Math.abs(b[t] - a[t]) > dai * 0.15) continue;             // chỉ xét mép mái song song với tường
        const c0 = Math.max(lo[k], Math.min(a[k], b[k])), c1 = Math.min(hi[k], Math.max(a[k], b[k]));
        if (c1 - c0 < Math.min(0.3, (hi[k] - lo[k]) / 2)) continue;                // phải đứng cạnh nhau thật
        const g = (c0 + c1) / 2, mep = a[t] + (b[t] - a[t]) * (g - a[k]) / (b[k] - a[k]), lech = mep - x;
        const ngoai = [0, 0]; ngoai[t] = mep + (phia ? 0.05 : -0.05); ngoai[k] = g;
        if (Math.abs(lech) > HIT_TUONG_M || !HH.namTrong(ngoai, P)) continue;       // phía ngoài bức tường phải là mái
        if (!tot || Math.abs(lech) < Math.abs(tot.lech)) tot = { truc: t, phia, lech };
      }
      if (tot) kqS.push(tot);
    }
    return kqS;
  }
  function hitTuong(v) {
    const m = mangCua(v); if (!m || !v.hop) return;
    const h = hopTheoMai(v.diem[0], v.diem[2], m), ds = tuongSat(h, m);
    if (!ds.length) return;
    const A = [...h.A], B = [...h.B];
    for (const { truc: t, phia, lech } of ds) { const q = (A[t] > B[t]) === !!phia ? A : B; q[t] += lech; }
    if (Math.min(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1])) < 0.1) return;
    v.diem = [A, [B[0], A[1]], B, [A[0], B[1]]].map(q => h.veAnh(...q));
  }
  // Đổi loại vật cản: nhà cao phải nhớ mảng mái nó đứng cạnh.
  function datLoai(v, loai) {
    v.loai = loai;
    if (loai !== 'nha-cao') { delete v.mang; return; }
    const m = mangGan(HH.trongTam(v.diem)); if (m) v.mang = m.id;
  }

  function themVatCan(a, b) {
    const nha = datVC.loai === 'nha-cao', giua = b && [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m = nha ? mangGan(giua) : mangChua(a) || (b && mangChua(b));
    let diem;
    if (!b) {               // cột anten: chạm 1 lần
      const h = hopTheoMai(a, a, m), r = COT_ANTEN_M / 2, [x, y] = h.A;
      diem = [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]].map(q => h.veAnh(...q));
    } else {
      const h = hopTheoMai(a, b, m);
      if (Math.min(Math.abs(h.A[0] - h.B[0]), Math.abs(h.A[1] - h.B[1])) < 0.1) {
        TI.thongBao('2 điểm thẳng hàng với cạnh mái. Chạm góc chéo đối diện của vật cản.', 'loi');
        return false;
      }
      diem = h.diem;
    }
    const v = { id: TI.taoId('vc'), ten: '', loai: datVC.loai, caoM: null, hop: true, diem };
    if (nha && m) { v.mang = m.id; hitTuong(v); }
    M().vatCan.push(v); chonId = v.id; datVC = null;
    return true;
  }
  // Dài × rộng (m) của vật cản hình hộp.
  function coVatCan(v) {
    const f = kq.f.vatCan(v), P = v.diem.map(f);
    return [HH.kc(P[0], P[1]), HH.kc(P[1], P[2])];
  }
  function datCoVatCan(v, i, met) {
    const m = mangCua(v), h = hopTheoMai(v.diem[0], v.diem[2], m), sat = v.loai === 'nha-cao' && m ? tuongSat(h, m).filter(x => x.truc === i) : [];
    const tam = [(h.A[0] + h.B[0]) / 2, (h.A[1] + h.B[1]) / 2], co = [Math.abs(h.B[0] - h.A[0]), Math.abs(h.B[1] - h.A[1])];
    if (sat.length) tam[i] += (sat[0].phia ? 1 : -1) * (co[i] - met) / 2;   // bức tường sát mái đứng yên, phía kia dời
    co[i] = met;
    const [x, y] = co.map(c => c / 2);
    v.diem = [[-x, -y], [x, -y], [x, y], [-x, y]].map(q => h.veAnh(tam[0] + q[0], tam[1] + q[1]));
  }

  // ---------- Vẽ lên khung ----------
  function veLai() { if (!henVe) henVe = requestAnimationFrame(() => { henVe = null; veNgay(); }); }
  const S = p => [p[0] * view.s + view.ox, p[1] * view.s + view.oy];
  const trungDiem = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

  function veNgay() {
    if (!ctx || !kq) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#1B2430'; ctx.fillRect(0, 0, kt.w, kt.h);
    if (anh) {
      ctx.save(); ctx.translate(view.ox, view.oy); ctx.scale(view.s, view.s);
      ctx.drawImage(anh, 0, 0); ctx.restore();
      const dangGo = lopO.contains(document.activeElement) && congCu === 'mai';   // đang gõ số thì ẩn bớt cho đỡ rối
      for (const m of M().mangMai) {
        const chon = congCu === 'mai' && m.id === chonId;
        veHinh(m.diem, MAU[m.loai] || MAU['be-tong'], chon, cham4 && chon, sang(m).gocHong);
        if (m.diem.length >= 3 && congCu === 'mai' && !dangGo && !(cham4 && chon)) {   // đang đánh dấu vật cản thì không để nhãn che mái
          const dt = dienTichThat(m);
          veNhan([...(dt && M().mangMai.length === 1 ? [] : [tenMang(m)]), ...(dt ? [`${TI.soVN(dt, 1)} m²`] : [])], ...tamHinh(m.diem.map(S)));
        }
      }
      // Vật cản nhỏ, đứng sát nhau: chỉ vẽ số tròn, tên xem ở danh sách cùng số.
      M().vatCan.forEach((v, i) => {
        if (congCu !== 'vat-can') {
          if (dangGo || v.diem.length < 3) return;
          ctx.beginPath(); v.diem.map(S).forEach((p, k) => k ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath();
          ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke(); ctx.setLineDash([]);
          return;
        }
        veHinh(v.diem, MAU.vatCan, congCu === 'vat-can' && v.id === chonId);
        if (v.diem.length >= 3) veSoTron(i + 1, ...HH.trongTam(v.diem.map(S)));
      });
      if (datVC && datVC.goc1) veDinh(S(datVC.goc1), MAU.chon, true);
      if (congCu === 'huong') veLaBan();
      if (keo) veKinhLup();
    }
    datViTriO();
    oGoiY.style.visibility = keo ? 'hidden' : '';   // đang kéo điểm thì nhường chỗ cho kính lúp
  }

  // ---------- Mũi tên Bắc: vòng la bàn giữa khung, kéo chữ B để xoay ----------
  const gocBac = () => SO(M().huongBac) ? M().huongBac : 0;
  const laBan = () => ({ c: [kt.w / 2, kt.h / 2 + 12], r: Math.max(60, Math.min(kt.w, kt.h - 120) * 0.36) });
  function veLaBan() {
    const { c, r } = laBan(), co = SO(M().huongBac), g0 = gocBac() * Math.PI / 180;
    const tai = (g, l) => [c[0] + Math.sin(g) * l, c[1] - Math.cos(g) * l];
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(c[0], c[1], r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(11,42,74,.28)'; ctx.fill();
    for (const [w, m] of [[5, 'rgba(255,255,255,.9)'], [2, MAU.khung]]) { ctx.lineWidth = w; ctx.strokeStyle = m; ctx.setLineDash(co ? [] : [8, 8]); ctx.stroke(); }
    const dau = tai(g0, r - 26), duoi = tai(g0 + Math.PI, r * 0.55);
    for (const [w, m] of [[9, '#fff'], [5, MAU.nang]]) { ctx.lineWidth = w; ctx.strokeStyle = m; ctx.beginPath(); ctx.moveTo(...duoi); ctx.lineTo(...dau); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    [['B', 0], ['Đ', 90], ['N', 180], ['T', 270]].forEach(([t, g]) => {
      const p = tai(g0 + g * Math.PI / 180, r), bac = t === 'B', R = bac ? 24 : 14;
      ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, Math.PI * 2); ctx.fillStyle = bac ? MAU.nang : '#fff'; ctx.fill();
      ctx.lineWidth = bac ? 3 : 1.5; ctx.strokeStyle = bac ? '#fff' : MAU.khung; ctx.stroke();
      ctx.font = `700 ${bac ? 20 : 14}px ${CHU}`; ctx.fillStyle = MAU.khung; ctx.fillText(t, p[0], p[1] + 0.5);
    });
    ctx.restore();
  }
  const chuanGoc = (g) => ((Math.round(g) % 360) + 360) % 360;
  // Số độ la bàn khi nhìn theo chiều từ dưới lên trên của ảnh.
  const doLaBan = () => SO(M().huongBac) ? chuanGoc(360 - M().huongBac) : null;
  function chuHuong() {
    const d = doLaBan();
    return d === null ? 'Chưa đặt hướng Bắc.' : `Phía trên ảnh là hướng ${BongDo.tenHuong(d)} (${d}°).`;
  }

  // Trọng tâm theo diện tích: mái có góc khuyết thì nhãn vẫn nằm trong lòng mái.
  function tamHinh(P) {
    const s = HH.dienTichCoDau(P) * 6;
    if (!s) return HH.trongTam(P);
    let x = 0, y = 0;
    P.forEach((a, i) => { const b = P[(i + 1) % P.length], c = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; });
    return [x / s, y / s];
  }

  function veHinh(diem, mau, chon, dangCham, gocHong) {
    if (!diem.length) return;
    const P = diem.map(S), net = chon ? MAU.chon : mau;
    ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p));
    if (P.length >= 3 && !dangCham) { ctx.closePath(); ctx.fillStyle = mau + (chon ? '38' : '2E'); ctx.fill(); }
    ctx.lineJoin = 'round';
    ctx.lineWidth = chon ? 5 : 3.5; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
    ctx.lineWidth = chon ? 2.5 : 1.8; ctx.strokeStyle = net; ctx.stroke();
    if (chon) P.forEach((p, i) => veDinh(p, i === gocHong ? MAU.vatCan : net, true));
  }
  function veDinh(p, mau) {
    ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = mau; ctx.stroke();
  }
  // Số tròn màu nắng đánh dấu vật cản (khớp số trong danh sách vật cản).
  function veSoTron(so, x, y) {
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = MAU.nang; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = MAU.khung; ctx.stroke();
    ctx.font = `700 11px ${CHU}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = MAU.khung; ctx.fillText(String(so), x, y + 0.5);
  }
  // Nhãn trên nền trắng bo góc: đọc được trên mọi nền ảnh.
  function veNhan(dong, x, y) {
    ctx.font = `600 13px ${CHU}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const cao = 18, rong = Math.max(...dong.map(d => ctx.measureText(d).width)) + 18, tong = dong.length * cao + 8;
    ctx.fillStyle = 'rgba(255,255,255,.94)';
    ctx.beginPath(); ctx.roundRect(x - rong / 2, y - tong / 2, rong, tong, 6); ctx.fill();
    ctx.fillStyle = MAU.khung;
    dong.forEach((d, i) => ctx.fillText(d, x, y - tong / 2 + 4 + cao / 2 + i * cao));
  }
  // Kính lúp: khi kéo 1 điểm, ngón tay che mất chỗ đang chấm → hiện phóng to ở góc trên.
  function veKinhLup() {
    const p = keo.diem(), sp = S(p), r = 58;
    const cx = sp[0] < kt.w / 2 ? kt.w - r - 10 : r + 10, cy = r + 10, z = Math.max(view.s * 3, 1.5);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#000'; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.translate(cx - p[0] * z, cy - p[1] * z); ctx.scale(z, z); ctx.drawImage(anh, 0, 0);
    ctx.restore();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = MAU.chon; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx - 14, cy); ctx.lineTo(cx + 14, cy); ctx.moveTo(cx, cy - 14); ctx.lineTo(cx, cy + 14); ctx.stroke();
  }

  // ---------- Ô số đo nổi trên ảnh ----------
  const doCanh = (m, i) => sang(m).f ? TiLeMai.doDaiThat(m, sang(m).f, m.diem[i], m.diem[(i + 1) % m.diem.length]) : null;
  const dienTichThat = (m) => sang(m).f ? HH.dienTich(m.diem.map(sang(m).f)) / TiLeMai.cosDoc(m) : null;

  function oNoi(nhan, truoc, gt, khiDoi, viTri) {
    const o = TI.oSo(gt, (n) => { khiDoi(n); luuSau(); tinhLai(); capNhat(); }, { 'aria-label': nhan, enterkeyhint: 'next' });
    o.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const k = dsO.findIndex(x => x.o === o), sau = [...dsO.slice(k + 1), ...dsO.slice(0, k)].find(x => x.can());
      if (sau) sau.o.focus(); else o.blur();
    });
    o.addEventListener('focus', () => { o.select(); veLai(); });
    o.addEventListener('blur', () => veLai());
    const chu = TI.el('span', { class: 'chu-do', 'aria-hidden': 'true' });
    const vo = TI.el('label', { class: 'o-so-do' }, chu, truoc ? TI.el('span', { class: 'khi-go' }, truoc) : null, o, TI.el('span', { class: 'khi-go' }, 'm'));
    return { vo, o, chu, viTri };
  }
  const lom = (d, i) => {    // góc i lõm vào trong mái
    const n = d.length, a = d[(i - 1 + n) % n], b = d[i], c = d[(i + 1) % n];
    return ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) * HH.dienTichCoDau(d) < 0;
  };
  function dungO() {
    dsO = [];
    const x = dangChon();
    if (x && congCu === 'mai' && !cham4 && x.diem.length >= 3) {
      dsO = x.diem.map((_, i) => ({
        ...oNoi(`Chiều dài cạnh ${i + 1}, đo bằng thước (mét)`, '', TiLeMai.canhCua(x, i), (n) => { x.canh[i] = n > 0 ? n : null; },
          (dangGo) => {     // nằm dọc theo cạnh, phía ngoài mái
            const a = S(x.diem[i]), b = S(x.diem[(i + 1) % x.diem.length]), g = trungDiem(a, b);
            const l = HH.kc(a, b) || 1, dau = HH.dienTichCoDau(x.diem) >= 0 ? 1 : -1;
            // Cạnh của góc khuyết: đặt số vào phía trong mái, không thì các số chụm vào nhau.
            const xa = dangGo ? 34 : lom(x.diem, i) || lom(x.diem, (i + 1) % x.diem.length) ? -17 : 17;
            let goc = Math.atan2(b[1] - a[1], b[0] - a[0]);
            if (goc > Math.PI / 2) goc -= Math.PI; else if (goc <= -Math.PI / 2) goc += Math.PI;
            return [g[0] + (b[1] - a[1]) / l * dau * xa, g[1] + (a[0] - b[0]) / l * dau * xa, dangGo ? 0 : goc];
          }),
        can: () => canDo(x).includes(i),
        nghi: () => sang(x).nghi === i,
        capNhat(o, chu) {
          const d = doCanh(x, i), go = TiLeMai.canhCua(x, i);
          o.placeholder = 'Số đo';
          chu.textContent = go ? `${TI.soVN(go, 2)} m` : canDo(x).includes(i) ? 'Đo cạnh này' : d ? `≈ ${TI.soVN(d, 1)}` : '';
        },
      }));
    } else if (x && congCu === 'vat-can' && !datVC && x.diem.length >= 3) {
      dsO = [{
        ...oNoi(`Chiều cao ${tenVatCan(x)} so với mặt mái (mét)`, 'Cao', x.caoM, (n) => { x.caoM = n > 0 ? n : null; },
          () => { const P = x.diem.map(S); return [HH.trongTam(P)[0], Math.max(...P.map(p => p[1])) + 34]; }),
        can: () => !(x.caoM > 0), nghi: () => false,
        capNhat(o, chu) { o.placeholder = 'Số đo'; chu.textContent = x.caoM > 0 ? `Cao ${TI.soVN(x.caoM, 2)} m` : 'Gõ chiều cao'; },
      }];
    }
    lopO.replaceChildren(...dsO.map(x => x.vo));
  }
  // Các cạnh nên đo tiếp: mái 4 góc cần 2 cạnh kề nhau, mái khác cần cạnh dài nhất.
  function canDo(m) {
    const n = m.diem.length, co = (i) => !!TiLeMai.canhCua(m, i), k = sang(m).ma;
    if (k === 'du' || k === 'goc-lech') return [];
    const dai = (i) => HH.kc(m.diem[i], m.diem[(i + 1) % n]);
    const lon = (ds) => [...ds].sort((a, b) => dai(b) - dai(a))[0];
    const tat = m.diem.map((_, i) => i), da = tat.filter(co);
    if (k === 'can-truc') return [lon(tat.filter(i => i % 2 !== da[0] % 2))];
    if (n !== 4) return da.length ? [] : [lon(tat)];
    if (!da.length) { const a = lon(tat); return [a, lon([(a + 1) % 4, (a + 3) % 4])]; }
    return [lon([(da[0] + 1) % 4, (da[0] + 3) % 4])];
  }
  function datViTriO() {
    for (const x of dsO) {
      const [px, py, goc = 0] = x.viTri(document.activeElement === x.o);
      const w = x.vo.offsetWidth, h = x.vo.offsetHeight, co = Math.abs(Math.cos(goc)), si = Math.abs(Math.sin(goc));
      const r = (w * co + h * si) / 2 + 6, c = (w * si + h * co) / 2 + 6;
      x.vo.style.transform = `translate(${kep(px, r, kt.w - r)}px, ${kep(py, c + 44, kt.h - c)}px) translate(-50%, -50%) rotate(${goc}rad)`;
    }
  }

  // ---------- Chạm, kéo, phóng to ----------
  const conTro = new Map();
  let cu = null;
  const toaDo = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const sangAnh = ([x, y]) => [(x - view.ox) / view.s, (y - view.oy) / view.s];
  const kep = (v, a, b) => Math.max(a, Math.min(b, v));
  const trongAnh = (q) => [kep(q[0], 0, anh.naturalWidth), kep(q[1], 0, anh.naturalHeight)];

  // Góc gần chỗ chạm của hình đang chọn (hình khác phải chọn trước, tránh kéo nhầm).
  function timDiem(p, banKinh) {
    const x = dangChon();
    if (!x || datVC) return null;
    let tot = null;
    x.diem.forEach((d, i) => { const l = HH.kc(S(d), p); if (l < banKinh && (!tot || l < tot.l)) tot = { l, x, i }; });
    return tot;
  }
  function keoGoc({ x, i }, q) {
    if (congCu === 'vat-can' && x.hop && coTiLe()) {   // vật cản hình hộp: giữ góc đối diện, luôn vuông theo mái
      const doi = (i + 2) % 4, r = hopTheoMai(x.diem[doi], q, mangCua(x)).diem;
      r.forEach((p, k) => { x.diem[(doi + k) % 4] = p; });
    } else x.diem[i] = q;
  }

  function ganSuKien() {
    conTro.clear(); cu = null;
    cv.addEventListener('pointerdown', (e) => {
      if (!anh) return;
      if (lopO.contains(document.activeElement)) document.activeElement.blur();
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ }
      const p = toaDo(e);
      conTro.set(e.pointerId, p);
      if (conTro.size === 1) {
        const lb = laBan(), xoay = congCu === 'huong' && HH.kc(p, lb.c) > lb.r * 0.3 && HH.kc(p, lb.c) < lb.r + 36;
        const trung = timDiem(p, e.pointerType === 'touch' ? 26 : 13);
        if (xoay) cu = { loai: 'xoay', g: Math.atan2(p[0] - lb.c[0], lb.c[1] - p[1]), goc: gocBac() };
        else cu = { loai: 'mot', bd: p, ox: view.ox, oy: view.oy, daDi: false, trung };
        if (trung) { const q = sangAnh(p), d = trung.x.diem[trung.i]; cu.lech = [d[0] - q[0], d[1] - q[1]]; }
      } else if (conTro.size === 2) {
        keo = null;
        const [a, b] = [...conTro.values()];
        cu = { loai: 'hai', d0: HH.kc(a, b), g0: trungDiem(a, b), s0: view.s, ox: view.ox, oy: view.oy };
      }
      veLai();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!conTro.has(e.pointerId)) return;
      const p = toaDo(e);
      conTro.set(e.pointerId, p);
      if (cu && cu.loai === 'hai' && conTro.size === 2) {
        const [a, b] = [...conTro.values()];
        const s = gioiHanS(cu.s0 * HH.kc(a, b) / cu.d0), g = trungDiem(a, b);
        const ix = (cu.g0[0] - cu.ox) / cu.s0, iy = (cu.g0[1] - cu.oy) / cu.s0;
        view = { s, ox: g[0] - ix * s, oy: g[1] - iy * s }; daPhong = true;
        veLai();
      } else if (cu && cu.loai === 'xoay') {
        const { c } = laBan(), g = Math.atan2(p[0] - c[0], c[1] - p[1]);
        M().huongBac = chuanGoc(cu.goc + (g - cu.g) * 180 / Math.PI); cu.daDi = true;
        capNhat();
      } else if (cu && cu.loai === 'mot') {
        const dx = p[0] - cu.bd[0], dy = p[1] - cu.bd[1];
        if (Math.hypot(dx, dy) > 5) cu.daDi = true;
        if (!cu.daDi) return;
        if (cu.trung) {
          const q = sangAnh(p);
          keo = { diem: () => cu ? cu.trung.x.diem[cu.trung.i] : q };
          keoGoc(cu.trung, trongAnh([q[0] + cu.lech[0], q[1] + cu.lech[1]]));
          tinhLai(); capNhat();
        } else { view.ox = cu.ox + dx; view.oy = cu.oy + dy; daPhong = true; }
        veLai();
      }
    });
    const ketThuc = (e, huy) => {
      if (!conTro.has(e.pointerId)) return;
      conTro.delete(e.pointerId);
      if (cu && cu.loai === 'xoay') { if (cu.daDi) luuSau(); cu = null; capNhat(); }
      if (cu && cu.loai === 'mot' && !huy) {
        if (cu.trung && cu.daDi) { if (cu.trung.x.loai === 'nha-cao') hitTuong(cu.trung.x); luuSau(); tinhLai(); veBang(); capNhat(); }
        else if (!cu.daDi) cham(cu.bd);
      }
      keo = null;
      if (conTro.size === 0 || (cu && cu.loai === 'hai')) cu = null;
      veLai();
    };
    cv.addEventListener('pointerup', (e) => ketThuc(e, false));
    cv.addEventListener('pointercancel', (e) => ketThuc(e, true));
    cv.addEventListener('wheel', (e) => {
      if (!anh) return;
      e.preventDefault();
      phong(Math.pow(1.0015, -e.deltaY), toaDo(e));
    }, { passive: false });
  }

  function cham(p) {
    if (congCu === 'huong') return;
    const q = trongAnh(sangAnh(p));
    if (cham4) {
      const m = dangChon();
      m.diem.push(q);
      luuSau();
      if (m.diem.length === 4 && !cham4.nhieuGoc) xongCham(); else veHet();
      return;
    }
    if (datVC) {
      if (datVC.loai === 'anten') themVatCan(q);
      else if (!datVC.goc1) datVC.goc1 = q;
      else if (!themVatCan(datVC.goc1, q)) datVC.goc1 = null;
      luuSau(); veHet();
      return;
    }
    const ds = dsCua();
    const trung = [...ds].reverse().find(x => x.diem.length >= 3 && HH.namTrong(q, x.diem));
    if (trung && trung.id !== chonId) { chonId = trung.id; veHet(); }
  }

  // ---------- Dòng gợi ý và nút nổi trên ảnh ----------
  function goiY() {
    if (!anh) return 'Tải ảnh mái chụp từ drone để bắt đầu.';
    if (cham4) {
      const n = dangChon().diem.length;
      return cham4.nhieuGoc ? `Chạm lần lượt các góc, đi vòng quanh mái (đã có ${n}). Đủ góc thì bấm Xong.` : `Chạm 4 góc của mái (${n}/4)`;
    }
    if (congCu === 'huong') return SO(M().huongBac) ? chuHuong() : 'Kéo chữ B xoay về đúng hướng Bắc của nhà.';
    const x = dangChon();
    if (congCu === 'mai') {
      if (!x) return 'Bấm "Thêm mảng mái" để vẽ.';
      const t = sang(x);
      return t.chu || (SO(t.nghi) ? 'Số đo chưa khớp. Bấm vào cạnh tô đỏ để sửa.' : t.canhBao.length ? 'Số đo chưa khớp, xem lại các cạnh.' : '') || `Đã xong ${tenMang(x)}. Kéo chấm tròn nếu cần chỉnh góc.`;
    }
    if (!coTiLe()) return 'Gõ số đo mái trước, rồi mới đánh dấu vật cản.';
    if (datVC) {
      const ten = tenLoai(LOAI_VAT_CAN, datVC.loai).toLowerCase();
      if (datVC.loai === 'nha-cao') return datVC.goc1 ? 'Chạm góc chéo đối diện của ngôi nhà.' : 'Chạm 1 góc nhà, ngay chân tường sát mái.';
      if (datVC.loai === 'anten') return 'Chạm vào chân cột anten.';
      return datVC.goc1 ? 'Chạm góc chéo đối diện.' : `Chạm 1 góc của ${datVC.loai === 'khac' ? 'vật cản' : ten}.`;
    }
    if (x && x.loai === 'nha-cao' && !(x.caoM > 0)) return 'Gõ chiều cao từ mặt mái ngay chân tường lên đỉnh mái trên.';
    if (x) return x.caoM > 0 ? 'Chọn loại bên dưới để thêm vật cản khác.' : `Gõ chiều cao ${tenVatCan(x).toLowerCase()}.`;
    return M().vatCan.length ? 'Chọn loại để thêm, hoặc chạm vào vật cản để sửa.' : 'Trên mái có gì thì chọn loại đó. Không có thì bỏ qua.';
  }
  function veNutNoi() {
    const nut = (icon, chu, viec, lop = '') => TI.el('button', { type: 'button', class: lop, onclick: viec }, ...(icon ? Icon.chu(icon, chu) : [chu]));
    const ds = [], lui = (viec) => ds.push(nut('arrow-back-up', 'Lùi', viec));
    if (cham4) {
      const m = dangChon(), n = m.diem.length;
      if (cham4.nhieuGoc && n >= 3) ds.push(nut('check', 'Xong', xongCham, 'chinh'));
      if (n) lui(() => { m.diem.pop(); luuSau(); veHet(); });
      if (!cham4.nhieuGoc) ds.push(nut('', 'Mái không phải 4 góc', () => { cham4.nhieuGoc = true; veHet(); }));
      if (M().mangMai.length > 1) ds.push(nut('x', 'Thôi', () => { boCham(); luuSau(); nhinVua(); veHet(); }));
    } else if (congCu === 'vat-can' && coTiLe() && anh) {
      if (datVC) ds.push(nut('x', 'Thôi', () => { datVC = null; veHet(); }));
      else ds.push(...LOAI_VAT_CAN.map(([ma, ten]) => nut('plus', ten, () => { datVC = { loai: ma, goc1: null }; chonId = null; veHet(); })));
    }
    nutNoi.replaceChildren(...ds);
    nutNoi.classList.toggle('cuon', congCu === 'vat-can' && !datVC);
  }

  // ---------- Bảng bên phải / bên dưới ----------
  function veHet() { tinhLai(); dungO(); veNutNoi(); veBang(); capNhat(); veLai(); }

  // Cập nhật chữ và số mà không dựng lại ô đang gõ.
  function capNhat() {
    for (const x of dsO) { x.capNhat(x.o, x.chu); x.vo.classList.toggle('can', x.can()); x.vo.classList.toggle('nghi', x.nghi()); }
    oGoiY.textContent = goiY();
    if (oHuong) { oHuong.chu.textContent = chuHuong(); if (document.activeElement !== oHuong.o) oHuong.o.value = doLaBan() === null ? '' : String(doLaBan()); oHuong.o.classList.toggle('can-dien', doLaBan() === null); }
    if (oTrangThai) oTrangThai.replaceChildren(...trangThai());
    vungBang.querySelectorAll('[data-dt]').forEach(o => {
      const m = M().mangMai.find(x => x.id === o.dataset.dt), dt = m && dienTichThat(m);
      o.textContent = dt ? `${TI.soVN(dt, 1)} m²` : 'Chưa đo';
    });
    vungBang.querySelectorAll('[data-cao]').forEach(o => {
      const v = M().vatCan.find(x => x.id === o.dataset.cao), co = v && v.caoM > 0;
      o.textContent = co ? `cao ${TI.soVN(v.caoM, 2)} m` : 'Chưa đo cao'; o.classList.toggle('thieu-do', !co);
    });
    veLai();
  }

  function trangThai() {
    const x = dangChon();
    if (congCu !== 'mai' || !x || cham4) return [];
    const t = sang(x), dt = dienTichThat(x);
    const loi = t.ma === 'goc-lech' || t.ma === 'khong-khop';
    const nhac = [dt || loi ? t.chu : '', ...t.canhBao].filter(Boolean);   // chưa đo thì dòng gợi ý trên ảnh đã nói rồi
    const vc = dt ? M().vatCan.filter(v => v.diem.length >= 3 && HH.namTrong(HH.trongTam(v.diem), x.diem))
      .reduce((s, v) => s + HH.dienTich(v.diem.map(kq.f.mang(x))), 0) / TiLeMai.cosDoc(x) : 0;
    return [
      dt ? TI.el('div', { class: 'so-lon' }, TI.el('b', {}, TI.soVN(dt, 1)), ' m²',
        vc > 0.05 ? TI.el('small', {}, `Trừ vật cản còn ${TI.soVN(dt - vc, 1)} m²`) : null) : null,
      nhac.length ? TI.el('p', { class: 'nhac-mai' + (loi ? ' loi' : '') }, Icon(loi ? 'alert-circle' : 'alert-triangle', { co: 18 }), TI.el('span', {}, nhac.join(' ')))
        : t.khop ? TI.el('p', { class: 'nhac-mai dat' }, Icon('circle-check', { co: 18 }), TI.el('span', {}, t.khop))
          : dt ? TI.el('p', { class: 'mo nho' }, 'Muốn chắc hơn thì gõ thêm số đo cạnh đối diện, app sẽ tự so (không bắt buộc).') : null,
      kq.cachCu ? TI.el('p', { class: 'mo nho' }, 'Đang dùng tỉ lệ đặt từ trước. Gõ số đo lên cạnh mái để thay.') : null,
    ].filter(Boolean);
  }

  function veBang() {
    vungCongCu.replaceChildren(TI.el('div', { class: 'phan-doan' }, ...CONG_CU.map(([ma, ten]) =>
      TI.el('button', { type: 'button', class: ma === congCu ? 'dang-chon' : '', 'aria-pressed': String(ma === congCu), onclick: () => chonCongCu(ma) },
        ten + (ma === 'vat-can' && M().vatCan.length ? ` (${M().vatCan.length})` : '')))));
    oHuong = null;
    vungBang.replaceChildren(...(congCu === 'mai' ? bangMai() : congCu === 'huong' ? bangHuong() : bangVatCan()));
  }

  const truong = (nhan, o, dv, ghiChu) => TI.el('label', { class: 'truong' }, TI.el('span', {}, nhan),
    dv ? TI.el('div', { class: 'co-don-vi' }, o, TI.el('i', {}, dv)) : o, ghiChu ? TI.el('small', { class: 'mo' }, ghiChu) : null);
  const phanDoan = (nhan, ds, gt, khiDoi) => TI.el('div', { class: 'truong' }, TI.el('span', {}, nhan),
    TI.el('div', { class: 'phan-doan', role: 'group', 'aria-label': nhan }, ...ds.map(([ma, ten]) =>
      TI.el('button', { type: 'button', class: ma === gt ? 'dang-chon' : '', 'aria-pressed': String(ma === gt), onclick: () => khiDoi(ma) }, ten))));
  const oChu = (x) => TI.el('input', { type: 'text', value: x.ten || '', oninput: (e) => { x.ten = e.target.value; luuSau(); veLai(); } });

  function bangMai() {
    const ds = M().mangMai, x = cham4 ? null : dangChon(), nd = [];
    oTrangThai = TI.el('div', { class: 'trang-thai-mai' });
    if (cham4) {
      nd.push(TI.el('ol', { class: 'cac-buoc-ve' },
        TI.el('li', {}, TI.el('b', {}, 'Chạm 4 góc mái'), ' trên ảnh, góc nào trước cũng được.'),
        TI.el('li', {}, TI.el('b', {}, 'Gõ số đo 2 cạnh kề nhau'), ' ngay trên ảnh, đo bằng thước.')),
        TI.el('p', { class: 'mo nho' }, 'Phóng to bằng 2 ngón hoặc con lăn chuột rồi hãy chấm, số đo sẽ chính xác hơn.'));
      return nd;
    }
    if (ds.length > 1) nd.push(TI.el('div', { class: 'danh-sach-hinh' }, ...ds.map(m => TI.el('button', {
      type: 'button', class: 'muc-hinh' + (m.id === chonId ? ' dang-chon' : ''), 'aria-pressed': String(m.id === chonId),
      onclick: () => { chonId = m.id; daPhong = false; nhinVua(); veHet(); },
    }, TI.el('i', { class: 'cham-mau', style: `background:${MAU[m.loai] || MAU['be-tong']}` }), tenMang(m), TI.el('small', { 'data-dt': m.id }, '')))));
    if (x) nd.push(oTrangThai,
      phanDoan('Loại mái', LOAI_MAI, x.loai, (ma) => {
        x.loai = ma;
        if (ma === 'ton' && x.doDocDo === 0) x.doDocDo = null;   // mái tôn phải nhập độ dốc thật
        if (ma === 'be-tong') x.doDocDo = 0;
        luuSau(); veHet();
      }),
      x.loai === 'ton' ? truong('Độ dốc mái', TI.oSo(x.doDocDo, n => { x.doDocDo = n; luuSau(); tinhLai(); capNhat(); },
        { placeholder: 'Chưa đo', class: SO(x.doDocDo) ? '' : 'can-dien' }), '°', 'Đo bằng ứng dụng thước đo độ nghiêng trên điện thoại.') : null,
      truong('Tên mảng mái', oChu(x)));
    nd.push(TI.el('div', { class: 'hang' },
      TI.el('button', { type: 'button', class: 'nut nho', disabled: !anh, onclick: () => { batDauCham(); daPhong = false; vuaKhung(); luuSau(); veHet(); } }, ...Icon.chu('plus', 'Thêm mảng mái')),
      x ? TI.el('button', { type: 'button', class: 'nut nho', onclick: () => {
        if (x.canh.some(Boolean) && !confirm(`Chấm lại "${tenMang(x)}" sẽ xóa các số đo trên cạnh. Chấm lại?`)) return;
        batDauCham(x); vuaKhung(); luuSau(); veHet();
      } }, ...Icon.chu('rotate', 'Chấm lại')) : null,
      x ? TI.el('button', { type: 'button', class: 'nut nho nguy-hiem', onclick: () => {
        if (!confirm(`Xóa "${tenMang(x)}"?`)) return;
        ds.splice(ds.indexOf(x), 1); chonId = ds.length ? ds[0].id : null;
        if (!ds.length) batDauCham();
        daPhong = false; nhinVua(); luuSau(); veHet();
      } }, ...Icon.chu('trash', 'Xóa')) : null));
    return nd.filter(Boolean);
  }

  function bangHuong() {
    oTrangThai = null;
    const o = TI.oSo(doLaBan(), (n) => { M().huongBac = SO(n) ? chuanGoc(-n) : null; luuSau(); capNhat(); }, { placeholder: 'Chưa đo' });
    const kl = TI.el('p', { class: 'huong-ket-luan' }), ht = hs.hienTrang || {};
    oHuong = { o, chu: kl };
    const matTien = [ht.huongNha, SO(ht.gocLaBan) ? `${TI.soVN(ht.gocLaBan)}°` : ''].filter(Boolean).join(', ');
    return [kl,
      truong('Số độ la bàn', o, '°', 'Đứng tại nhà, quay mặt theo chiều từ dưới lên trên của ảnh, mở la bàn trên điện thoại rồi gõ số độ vào đây.'),
      matTien ? TI.el('p', { class: 'mo nho' }, `Phiếu khảo sát ghi mặt tiền hướng ${matTien}. So lại với mũi tên cho khớp.`) : null,
      TI.el('p', { class: 'mo nho' }, 'Đứng xa mái tôn, cột sắt, xe máy vì la bàn dễ bị lệch. Hướng Bắc dùng để xem bóng đổ ở bước Xếp pin và 3D.'),
      SO(M().huongBac) ? TI.el('div', { class: 'hang' }, TI.el('button', { type: 'button', class: 'nut nho', onclick: () => { M().huongBac = null; luuSau(); veHet(); } }, ...Icon.chu('trash', 'Bỏ hướng đã đặt'))) : null,
    ].filter(Boolean);
  }

  function bangVatCan() {
    const ds = M().vatCan, x = dangChon(), nd = [];
    oTrangThai = null;
    if (!coTiLe()) return [TI.el('p', { class: 'mo' }, 'Cần số đo mái để biết vật cản to bao nhiêu.'),
      TI.el('button', { type: 'button', class: 'nut', onclick: () => chonCongCu('mai') }, 'Về Mái nhà để gõ số đo')];
    if (!ds.length) return [TI.el('p', { class: 'mo' }, 'Chưa có vật cản. Bấm loại vật cản trên ảnh, rồi chạm 2 góc đối diện của nó. Mái trống thì bỏ qua phần này.')];
    nd.push(TI.el('div', { class: 'danh-sach-hinh' }, ...ds.map((v, i) => TI.el('button', {
      type: 'button', class: 'muc-hinh' + (v.id === chonId ? ' dang-chon' : ''), 'aria-pressed': String(v.id === chonId),
      onclick: () => { chonId = v.id; datVC = null; veHet(); },
    }, TI.el('span', { class: 'so-tron', 'aria-hidden': 'true' }, String(i + 1)), tenVatCan(v),
      TI.el('small', { 'data-cao': v.id }, '')))));
    if (!x) return nd;
    const co = x.hop && x.loai !== 'anten' ? coVatCan(x) : null;
    const oCo = (nhan, i) => truong(nhan, TI.oSo(Math.round(co[i] * 100) / 100, () => {}, { onchange: (e) => {
      const n = TI.docSo(e.target.value);
      if (!(n > 0)) { e.target.value = TI.soVN(co[i], 2); return; }
      datCoVatCan(x, i, n); luuSau(); veHet();
    } }), 'm');
    nd.push(
      truong('Loại', TI.el('select', { onchange: (e) => { datLoai(x, e.target.value); luuSau(); veHet(); } },
        ...LOAI_VAT_CAN.map(([ma, ten]) => TI.el('option', { value: ma, selected: x.loai === ma }, ten)))),
      co ? TI.el('div', { class: 'luoi-o' }, oCo('Cạnh thứ nhất', 0), oCo('Cạnh thứ hai', 1)) : null,
      x.loai === 'nha-cao' ? TI.el('p', { class: 'mo nho' }, 'Dùng cho nhà mình hoặc nhà bên cao hơn mái. Chiều cao đo từ mặt mái ngay chân tường lên đỉnh mái trên; mái dốc dọc theo tường thì đo ở giữa bức tường. Nếu mái trên cũng lắp pin thì vẽ nó là một mảng mái, không vẽ là Nhà cao.') : null,
      truong('Tên (không bắt buộc)', oChu(x)),
      TI.el('div', { class: 'hang' }, TI.el('button', { type: 'button', class: 'nut nho nguy-hiem', onclick: () => {
        if (!confirm(`Xóa "${tenVatCan(x)}"?`)) return;
        ds.splice(ds.indexOf(x), 1); chonId = null; luuSau(); veHet();
      } }, ...Icon.chu('trash', 'Xóa vật cản'))));
    return nd.filter(Boolean);
  }

  // Dùng cho kiểm thử: xem trạng thái khung vẽ.
  const _trangThai = () => ({ view: { ...view }, kt: { ...kt }, congCu, chonId, cham4, datVC, kq });

  return { ve, tenVatCan, boDoiCuaHoSo: (h) => h.mai ? boDoi(h.mai).f : null, _trangThai };
})();
