// Phần giao diện dùng chung khi xem bóng đổ (Xếp pin và 3D): 2 thanh kéo giờ / tháng, chú giải màu, thẻ kết quả.
// Phần tính ở js/bong-do.js. Giờ và tháng đang chọn giữ chung cho 2 màn.
const ThanhBong = (() => {
  const SO = BongDo.SO;
  const MAU = ['#1d3557', '#F7C98B', '#E8872B', '#9A3B00'];      // không che → che nhiều. Đỏ để dành cho tấm không vừa chỗ.
  const MAU_CHU = ['#ffffff', '#0B2A4A', '#0B2A4A', '#ffffff'];
  const st = { gio: 9, thang: 12 };                               // 21/12: bóng gần như dài nhất trong năm
  const nam = () => new Date().getFullYear();

  const chuGio = (g) => { const p = Math.round(g * 60); return `${Math.floor(p / 60)}:${String(p % 60).padStart(2, '0')}`; };
  const chuNgay = (th = st.thang) => `${BongDo.NGAY}/${th}`;
  const matTroi = (hs) => BongDo.matTroi(BongDo.viTri(hs), nam(), st.thang, BongDo.NGAY, st.gio);

  function thanhKeo(khiDoi) {
    const mot = (nhan, min, max, buoc, gt, chu, dat) => {
      const so = TI.el('b', {}, chu(gt));
      const o = TI.el('input', { type: 'range', class: 'tn-keo', min: String(min), max: String(max), step: String(buoc), 'aria-label': nhan, 'aria-valuetext': chu(gt),
        oninput: (e) => { const n = Number(e.target.value); dat(n); so.textContent = chu(n); o.setAttribute('aria-valuetext', chu(n)); khiDoi(); } });
      o.value = String(gt);
      return TI.el('label', { class: 'keo-bong' }, TI.el('span', {}, nhan, ' ', so), o);
    };
    return TI.el('div', { class: 'thanh-bong' },
      mot('Giờ', 36, 108, 1, Math.round(st.gio * 6), (n) => chuGio(n / 6), (n) => { st.gio = n / 6; }),
      mot('Tháng', 1, 12, 1, st.thang, (n) => String(n), (n) => { st.thang = n; }));
  }

  // Dòng trên khung vẽ: ngày giờ và chỗ mặt trời đang đứng.
  function dongNang(hs) {
    const m = matTroi(hs);
    return `Ngày ${chuNgay()}, ${chuGio(st.gio)}: ` + (m.cao > 0 ? `nắng từ hướng ${BongDo.tenHuong(m.huong)}, mặt trời cao ${Math.round(m.cao)}°` : 'mặt trời chưa mọc hoặc đã lặn');
  }
  const dongThieu = (ds) => `Chưa xem được bóng: thiếu ${ds[0].chu}${ds.length > 1 ? ` và ${ds.length - 1} số khác` : ''}. Danh sách ở bảng thông số.`;

  function dongTam(kq, id, cfg) {
    const o = kq && kq.thang[st.thang - 1].tam.get(id);
    if (!o) return '';
    if (o.gio < 0.01) return `Tấm này không bị che trong ngày ${chuNgay()} (${cfg.bongGioDau}–${cfg.bongGioCuoi} giờ).`;
    const ds = [...o.do.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t, g]) => `${t} ${TI.soVN(g, 1)} giờ`);
    const dau = `Tấm này bị che ${TI.soVN(o.gio, 1)} giờ ngày ${chuNgay()}`;
    return o.do.size === 1 ? `${dau}, do ${[...o.do.keys()][0]}.` : `${dau}: ${ds.join(', ')}.`;
  }

  function chuGiai(cfg) {
    const v = TI.soVN(cfg.bongMucVua, 1), n = TI.soVN(cfg.bongMucNhieu, 1);
    return TI.el('ul', { class: 'chu-giai-bong' }, ...['Không bị che', `Dưới ${v} giờ`, `${v} đến ${n} giờ`, `Trên ${n} giờ`].map((t, i) =>
      TI.el('li', {}, TI.el('i', { style: `background:${MAU[i]}` }), t)));
  }

  // Thẻ kết quả trong bảng thông số. kq = BongDo.tinhNam(...) hoặc null; kWhNam = sản lượng cả năm khi không bị che.
  function the({ hs, thieu, kq, cfg, kWhNam, coTam }) {
    if (thieu.length) return TI.el('div', { class: 'the the-bong' }, TI.el('h4', {}, 'Bóng đổ'),
      TI.el('p', {}, 'Điền đủ các số sau thì mới tính được bóng:'),
      TI.el('ul', { class: 'ds-thieu' }, ...thieu.map(t => TI.el('li', {}, TI.el('a', { href: t.href }, t.chu)))));
    const noi = BongDo.viTri(hs), nd = [TI.el('h4', {}, 'Bóng đổ')];
    if (!coTam || !kq) nd.push(TI.el('p', {}, 'Chưa xếp tấm pin nên chưa có số giờ bị che. Vẫn kéo giờ và tháng để xem bóng được.'));
    else {
      const t = kq.thang[st.thang - 1], ds = [...t.tam.values()], dem = [0, 0, 0, 0], pt = (x) => `${TI.soVN(x * 100, 1)}%`;
      ds.forEach(o => dem[BongDo.muc(o.gio, cfg)]++);
      nd.push(
        SO(kq.matNam) ? TI.el('div', { class: 'so-lon' }, TI.el('b', {}, pt(kq.matNam)), ' sản lượng cả năm bị mất (ước tính)',
          SO(kWhNam) ? TI.el('small', {}, `Khoảng ${TI.soVN(kWhNam * kq.matNam, 0)} trong ${TI.soVN(kWhNam, 0)} kWh mỗi năm`) : null)
          : TI.el('p', {}, TI.el('a', { href: '#/cai-dat/nang-khu-vuc' }, 'Điền đủ giờ nắng 12 tháng'), ' để ước tính sản lượng mất cả năm.'),
        TI.el('p', {}, `Ngày ${chuNgay()}: ${ds.length - dem[0]}/${ds.length} tấm bị che, trong đó ${dem[3]} tấm trên ${TI.soVN(cfg.bongMucNhieu, 1)} giờ. Mất khoảng ${pt(t.mat)} sản lượng ngày đó.`),
        TI.el('p', { class: 'nho-dam' }, `Số trên tấm là số giờ bị che, đếm từ ${TI.soVN(cfg.bongGioDau, 1)} đến ${TI.soVN(cfg.bongGioCuoi, 1)} giờ`), chuGiai(cfg),
        TI.el('details', { class: 'nhom' }, TI.el('summary', {}, 'Xem cả 12 tháng'), TI.el('div', { class: 'nhom-noi-dung' },
          TI.el('table', { class: 'bang-so' },
            TI.el('thead', {}, TI.el('tr', {}, TI.el('th', {}, 'Tháng'), TI.el('th', {}, `Tấm che trên ${TI.soVN(cfg.bongMucNhieu, 1)} giờ`), TI.el('th', {}, 'Mất'))),
            TI.el('tbody', {}, ...kq.thang.map((x, i) => TI.el('tr', {}, TI.el('td', {}, String(i + 1)),
              TI.el('td', {}, String([...x.tam.values()].filter(o => BongDo.muc(o.gio, cfg) === 3).length)), TI.el('td', {}, pt(x.mat)))))))));
      nd.push(TI.el('p', { class: 'mo nho' }, 'Đây là số ước tính, chưa đưa vào báo giá. Bóng chạm một phần tấm cũng coi như tấm mất hết điện lúc đó, nên thường cao hơn thực tế. Chưa tính việc một tấm bị che kéo giảm cả chuỗi.'));
    }
    nd.push(TI.el('p', { class: 'mo nho' }, noi.gps ? 'Vị trí mặt trời tính theo GPS của hồ sơ.' : 'Hồ sơ chưa có GPS nên vị trí mặt trời đang tính theo TP Thanh Hóa.'));
    return TI.el('div', { class: 'the the-bong' }, ...nd);
  }

  // Nạp các số dùng chung: mốc giờ, giờ nắng, PR.
  async function napCauHinh() {
    const cfg = await BongDo.cauHinh(), nang = (await DuLieu.lay('nang-khu-vuc')).bang.dong.map(r => r.gioNangDinh);
    return { cfg, nang, PR: await DuLieu.giaTri('cau-hinh', 'PR') };
  }
  function sanLuongNam(soTam, tp, nap) {
    if (!tp || !SO(tp.congSuatW) || !SO(nap.PR) || nap.nang.length !== 12 || !nap.nang.every(SO)) return null;
    return TaiChinh.sanLuongThang(soTam * tp.congSuatW / 1000, nap.nang, nap.PR).reduce((a, b) => a + b, 0);
  }

  return { st, nam, MAU, MAU_CHU, matTroi, thanhKeo, dongNang, dongThieu, dongTam, the, napCauHinh, sanLuongNam };
})();
