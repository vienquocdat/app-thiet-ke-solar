const $ = (id) => document.getElementById(id),
  v = (id) => Number($(id).value),
  num = (n) => n.toLocaleString("vi-VN", { maximumFractionDigits: 3 }),
  money = (n) => num(n) + " đ",
  custom = ["rack", "wire", "labor", "dcLength", "dcPrice", "extraFee"];
let tariff = window.hdtEVN,
  sun = window.hdtSun;
const cloud = !!window.google?.script?.run;
let db = null,
  revision = 0;
const escapeText = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
function priceState(title, message = "", ready = false) {
  $("source").textContent = title;
  $("source").classList.toggle("ready", ready);
  $("notice").hidden = !message;
  $("notice").textContent = message;
}
function priceError(message) {
  db = null;
  document.querySelector("main").hidden = document.querySelector("footer").hidden = true;
  $("status").textContent = message;
  priceState("Chưa có giá", message + " Mở Cài đặt để thử lại hoặc đọc Excel.");
}
function start(label) {
  $("settings").close();
  revision++;
  db = null;
  current = null;
  saved = [];
  list();
  document.querySelector("main").hidden = true;
  document.querySelector("footer").hidden = true;
  priceState("Đang tải " + label + "…");
  $("status").textContent = "Đang kiểm tra bảng dữ liệu…";
  return revision;
}
function populate(id, options) {
  $(id).replaceChildren(
    ...options.map(([label, value, key, kw]) => {
      const opt = new Option(label, String(value));
      opt.dataset.key = key;
      if (kw) opt.dataset.kw = kw;
      return opt;
    }),
  );
}
const selected = (id) => $(id).selectedOptions[0]?.dataset.key;
const positive = (x) => Number.isFinite(x) && x > 0;
const single = (rows) => (rows.length === 1 ? rows[0] : null);
function connect(data, label) {
  const read = (sheet, title) => {
    if (data[sheet]?.[0]?.[0] !== title) throw Error("Kiểm tra trang " + sheet);
    return data[sheet].slice(1).filter((r) => r[0]);
  };
  const devices = read("THIET_BI", "Mã dòng"),
    source = read("NGUON", "Mã nguồn"),
    price = read("GIA_NHAP", "Mã dòng");
  const groups = read("CONG_GIA", "Nhóm khách"),
    services = read("THI_CONG", "Mã");
  const cabinets = read("TU_DIEN", "Mã tủ").filter(
    (r) => r[5] === "Duyệt" && positive(r[3]),
  );
  const pairs = read("TUONG_THICH", "Mã biến tần");
  const map = new Map();
  const expiry = data.CAU_HINH?.find((r) => r[0] === "Thời hạn giá nhập")?.[1];
  const enabledColumn = data.THIET_BI[0][11] === "Sử dụng";
  const today = Math.floor((Date.now() + 7 * 3600000) / 86400000) + 25569;
  const byCode = new Map();
  for (const row of price) {
    if (!byCode.has(row[0])) byCode.set(row[0], []);
    byCode.get(row[0]).push(row);
  }
  let tiers = 0;
  for (const d of devices) {
    if (d[1] === "Biến tần" && !(d[7] >= 5)) continue;
    if (d[1] === "Pin lưu trữ" && !(d[8] >= 10)) continue;
    // Bảng Excel cũ chưa có cột L, giữ trạng thái ngừng dùng trong J.
    if (
      d[9] === "Ngừng dùng" ||
      (enabledColumn && ![true, 1, "1", "TRUE"].includes(d[11]))
    )
      continue;
    const rows = byCode.get(d[0]) || [];
    const approved = rows.filter((r) => r[6] === "Duyệt");
    let p = single(approved);
    if (!p && approved.length === 0 && rows.length === 1) {
      const row = rows[0];
      const automatic =
        (d[0].startsWith("DAT-") && row[3] === "H • Gồm VAT") ||
        (d[1] === "Tấm pin" && row[3] === "Đồng giá / tấm");
      if (automatic && (!row[6] || row[6] === "Chờ duyệt")) p = row;
    }
    if (!p && rows.length > 1) tiers++;
    if (!positive(p?.[4]) || p[7] !== d[1]) continue;
    const period = single(
      source.filter((r) => r[0] === String(d[0]).split("-")[0]),
    )?.[4];
    const age =
      !positive(period) || period > today
        ? "Chưa xác nhận ngày giá"
        : positive(expiry) && today - period >= expiry
          ? "Giá đã quá hạn"
          : !positive(expiry)
            ? "Chưa đặt hạn giá"
            : "";
    if (map.has(d[0])) throw Error("Trùng mã thiết bị " + d[0]);
    map.set(d[0], { d, cost: p[4], age });
  }
  const codes = [...map.values()].map((x) => x.d);
  const labels = [...new Set(groups.map((r) => r[0]))];
  const org = Object.fromEntries(
    (data.DOANH_NGHIEP || [])
      .slice(1)
      .filter((r) => r[0])
      .map((r) => [r[0], r[1]]),
  );
  const hasPV = ["PV_MIN_KWP", "PV_MAX_KWP", "DC_AC_PCT"].every(
    (key, i) => data.THIET_BI[0][12 + i] === key);
  db = { map, groups, cabinets, pairs, services, codes, org, hasPV };
  const choices = (type, col) =>
    codes
      .filter((d) => d[1] === type && positive(d[col]))
      .map((d) => [d[2] + " · " + d[3], d[col], d[0]]);
  populate(
    "group",
    labels.map((t) => [t, t, t]),
  );
  populate("panel", choices("Tấm pin", 6));
  populate("bat", [["Không lưu trữ", 0, ""], ...choices("Pin lưu trữ", 8)]);
  $("panel").options.length && ($("panel").selectedIndex = 0);
  $("status").textContent =
    devices.length +
    " thiết bị · " +
    price.length +
    " dòng giá · " +
    map.size +
    " mã có giá dùng để dự toán. " +
    (tiers
      ? tiers + " mã nhiều mức cần chọn một dòng Duyệt tại GIA_NHAP cột G. "
      : "") +
    (cabinets.length ? "" : "Chưa có tủ được duyệt. ") +
    (services.some((r) => !positive(r[3]))
      ? "Kiểm tra đơn giá THI_CONG. "
      : "") +
    (groups.some((r) => !Number.isFinite(r[2])) ? "Điền tỷ lệ CONG_GIA." : "");

  $("stamp").textContent =
    label + " · Đọc lúc " + new Date().toLocaleTimeString("vi-VN");
  $("footnote").textContent = "Dự toán gồm VAT";
  $("customer").textContent =
    "Dự toán sơ bộ • Cần xác nhận lại giá và kỹ thuật trước khi chốt.";
  for (const id of [...custom, "disc", "km"]) $(id).value = "";
  $("usage").textContent = "";
  $("peak").value = "";
  for (const id of ["summer","winter","summerKwh","winterKwh"]) $(id).value = "";
  readings = {};
  periodDrafts = {};
  $("qty").value = "1";
  $("nb").value = "1";
  document.querySelector("main").hidden = false;
  document.querySelector("footer").hidden = false;
  setup(phase);
  if (!map.size) {
    priceState("Thiếu giá", "Chưa có mã có giá hợp lệ. Kiểm tra bảng giá trong Cài đặt.");
  } else {
    priceState(label === "Google Sheets" ? "● Đã đồng bộ giá" : "● Excel nội bộ", "", true);
  }
}
function setCatalog(p) {
  populate(
    "inv",
    db.codes
      .filter((d) => d[1] === "Biến tần" && +d[4] === p && positive(d[7]))
      .map((d) => [
        d[2] + " · " + d[3] + " · " + d[7] + " kW",
        d[0],
        d[0],
        d[7],
      ]),
  );
  populate(
    "cab",
    db.cabinets.filter((r) => +r[2] === p).map((r) => [r[1], r[0], r[0]]),
  );
  $("bat").disabled = false;
  $("bat").value = "0";
  refresh();
}
// Cặp chưa có tài liệu chỉ dùng dự toán. Không gợi ý cặp bị loại.
function pairOK(inv, bat, n) {
  if (!bat.dataset.key) return true;
  const matches = db.pairs.filter(
    (r) => r[0] === inv.dataset.key && r[1] === bat.dataset.key,
  );
  if (db.map.get(inv.dataset.key)?.d[5] !== "Hybrid") return false;
  if (!matches.length) {
    const battery = db.map.get(bat.dataset.key)?.d;
    return phase !== 3 && !/^(Tủ công nghiệp|Mô-đun cao áp)/.test(battery?.[15] || "");
  }
  const match = single(matches);
  return (
    match?.[6] === "Tương thích" &&
    positive(match[2]) &&
    positive(match[3]) &&
    n >= match[2] &&
    n <= match[3] &&
    !match[4] &&
    db.map.get(inv.dataset.key)?.d[5] === "Hybrid"
  );
}
function pvKey(inv) {
  return "hdt-pv-v1:" + JSON.stringify([inv.dataset.key || "demo", inv.text, inv.dataset.kw]);
}
function sheetRange(inv) {
  const row = db?.hasPV && db.map.get(inv.dataset.key)?.d;
  const blank = x => x == null || x === "";
  if (!row || row.slice(12, 15).every(blank)) return null;
  const power = +inv.dataset.kw;
  // M and O are optional sizing preferences, never infer a manufacturer minimum.
  const min = blank(row[12]) ? power : row[12], max = row[13];
  const ratio = blank(row[14]) ? 100 * min / power : row[14];
  if (Number.isFinite(min) && min >= 0 && positive(max) && positive(ratio) &&
      !outside(power * ratio / 100, {min, max}))
    return {min, max, ratio, shared:true, defaultMin:blank(row[12])};
  return {min:0, max:0, ratio:100, invalid:true};
}
function pvRange(inv) {
  const power = +inv.dataset.kw;
  const sheet = sheetRange(inv);
  if (sheet?.invalid) return sheet;
  try {
    const r = JSON.parse(localStorage.getItem(pvKey(inv)));
    if (r && Number.isFinite(r.min) && r.min >= 0 && positive(r.max) && r.max >= r.min &&
        positive(r.ratio) && (!sheet || r.max <= sheet.max)) return r;
  } catch {}
  return sheet || {min: power, max: power * 1.3, ratio: 100, assumed: true};
}
function outside(kw, r) {
  return kw < r.min - 1e-9 || kw > r.max + 1e-9;
}
function editRange() {
  const inv = $("inv").options[$("pvModel").selectedIndex];
  if (!inv) return;
  const r = pvRange(inv);
  $("pvMin").value = +(100 * r.min / inv.dataset.kw).toFixed(6);
  $("pvMax").value = +r.max.toFixed(6);
  $("pvRatio").value = r.ratio;
  $("pvNote").textContent = r.invalid ? "Dữ liệu M–O chưa hợp lệ. Model đang bị loại khỏi đề xuất." :
    r.defaultMin ? "Trần PV theo bảng HDT. Mức tối thiểu 100% là giả định của app." :
    r.shared ? "Đang dùng thông số từ bảng HDT." : r.assumed ? "Tạm tính 100–130% khi thiếu dữ liệu riêng." : "Đang dùng giới hạn riêng.";
}
$("pvModel").onchange = editRange;
function saveRange(clear) {
  const inv = $("inv").options[$("pvModel").selectedIndex];
  if (!inv) return;
  const r = {min:v("pvMin") * inv.dataset.kw / 100, max:v("pvMax"), ratio:v("pvRatio")};
  r.ratio = Math.max(r.ratio, v("pvMin"));
  const sheet = sheetRange(inv);
  if (!clear && sheet && (sheet.invalid || r.max > sheet.max))
    return $("pvNote").textContent = "Kiểm tra bảng HDT. Giới hạn riêng không được vượt trần PV của model.";
  if (!clear && (r.min > r.max || outside(r.ratio * inv.dataset.kw / 100, r)))
    return $("pvNote").textContent = "Kiểm tra khoảng PV và tỷ lệ khuyến nghị trong khoảng đó.";
  try {
    if (clear) localStorage.removeItem(pvKey(inv));
    else localStorage.setItem(pvKey(inv), JSON.stringify(r));
  } catch {
    return $("pvNote").textContent = "Trình duyệt không cho lưu. Chưa áp dụng thay đổi.";
  }
  editRange();
  refresh();
}
$("pvForm").onsubmit = e => { e.preventDefault(); saveRange(false); };
$("pvClear").onclick = () => saveRange(true);
function realLines(q, kw, issues, inv, bat, count, preview) {
  const sell = (key, amount, cost, edit) => {
    if (!preview && edit) $(edit).placeholder = "Chưa có giá";
    if (edit && $(edit).value !== "") return v(edit);
    const rate = single(
      db.groups.filter((r) => r[0] === $("group").value && r[1] === key),
    )?.[2];
    if (!positive(cost) || !Number.isFinite(rate) || rate < 0) {
      issues.push(key + (!positive(cost) ? " · Thiếu đơn giá hợp lệ" : " · Chưa có tỷ lệ hợp lệ cho nhóm khách"));
      return null;
    }
    const value = Math.round(cost * amount * (1 + rate));
    if (!preview && edit) $(edit).placeholder = num(value);
    return value;
  };
  const item = (id, type, n) => sell(type, n, db.map.get(id === "panel" ? selected(id) : (id === "inv" ? inv : bat).dataset.key)?.cost);
  const service = (code, n, key, edit) => {
    const r = single(db.services.filter((r) => r[0] === code));
    return sell(
      key,
      n,
      r?.[2] === (code === "TC05" ? "km" : "kWp") ? r[3] : null,
      edit,
    );
  };
  if (!preview && !pairOK(inv, bat, count))
    issues.push("Kiểm tra tương thích, số bộ pin và phụ kiện bắt buộc");
  if (!$("km").value)
    issues.push("Nhập km một chiều, ghi 0 nếu không tính phí");
  return [
    ["Tấm pin × " + q, item("panel", "Tấm pin", q)],
    ["Biến tần", item("inv", "Biến tần", 1)],
    [
      "Lưu trữ × " + (+bat.value ? count : 0),
      +bat.value ? item("bat", "Pin lưu trữ", count) : 0,
    ],
    [
      "Tủ điện",
      sell(
        "Tủ điện",
        1,
        single(db.cabinets.filter((r) => r[0] === selected("cab")))?.[3],
      ),
    ],
    [
      "Khung giàn",
      v("roof")
        ? service(v("roof") === 650 ? "TC01" : "TC02", kw, "Khung giàn", "rack")
        : 0,
    ],
    ["Dây dẫn, tiếp địa, phụ kiện", service("TC03", kw, "Dây và phụ kiện", "wire")],
    ["Nhân công", service("TC04", kw, "Nhân công", "labor")],
    [
      "Vận chuyển · " + num(v("km")) + " km",
      v("km") ? service("TC05", v("km"), "Vận chuyển") : 0,
    ],
    ["Chiết khấu", -v("disc")],
  ];
}
function loadCloud() {
  const version = start("Google Sheets");
  google.script.run
    .withSuccessHandler((data) => {
      if (revision !== version) return;
      try {
        connect(data, "Google Sheets");
      } catch (e) {
        priceError(e.message);
      }
    })
    .withFailureHandler(() => {
      if (revision === version)
        priceError("Không đọc được bảng. Kiểm tra mạng và tài khoản Google được chia sẻ file HDT.");
    })
    .docGia();
}

// Chỉ đọc giá trị lưu sẵn trong XLSX của HDT. Không thực thi công thức hay liên kết.
async function readExcel(file) {
  if (file.size > 8 * 1024 * 1024) throw Error("File vượt quá 8 MB.");
  const bytes = await file.arrayBuffer(),
    view = new DataView(bytes);
  const short = (i) => view.getUint16(i, true),
    long = (i) => view.getUint32(i, true);
  const text = (b) => new TextDecoder().decode(b),
    index = new Map();
  let end = bytes.byteLength - 22;
  while (end >= 0 && long(end) !== 0x06054b50) end--;
  if (end < 0) throw Error("Cần chọn file Excel .xlsx.");
  for (let i = 0, p = long(end + 16); i < short(end + 10); i++) {
    if (long(p) !== 0x02014b50) throw Error("File Excel không hợp lệ.");
    index.set(text(bytes.slice(p + 46, p + 46 + short(p + 28))), p);
    p += 46 + short(p + 28) + short(p + 30) + short(p + 32);
  }
  let remaining = 24000000;
  async function xml(name) {
    const p = index.get(name),
      off = long(p + 42),
      a = off + 30 + short(off + 26) + short(off + 28);
    let stream = new Blob([bytes.slice(a, a + long(p + 20))]).stream();
    if (short(p + 10) === 8)
      stream = stream.pipeThrough(new DecompressionStream("deflate-raw"));
    const reader = stream.getReader(),
      chunks = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      remaining -= value.length;
      if (remaining < 0) {
        await reader.cancel();
        throw Error("Bảng quá lớn.");
      }
      chunks.push(value);
    }
    return new DOMParser().parseFromString(
      await new Blob(chunks).text(),
      "application/xml",
    );
  }
  const book = await xml("xl/workbook.xml"),
    rels = await xml("xl/_rels/workbook.xml.rels");
  const strings = index.has("xl/sharedStrings.xml")
    ? [
        ...(await xml("xl/sharedStrings.xml")).getElementsByTagNameNS(
          "*",
          "si",
        ),
      ].map((e) => e.textContent)
    : [];
  const result = {};
  for (const s of book.getElementsByTagNameNS("*", "sheet")) {
    const name = s.getAttribute("name");
    if (
      ![
        "THIET_BI",
        "GIA_NHAP",
        "CONG_GIA",
        "NGUON",
        "TU_DIEN",
        "THI_CONG",
        "TUONG_THICH",
        "CAU_HINH",
        "DOANH_NGHIEP",
      ].includes(name)
    )
      continue;
    const rel = [...rels.getElementsByTagNameNS("*", "Relationship")].find(
      (e) =>
        e.getAttribute("Id") ===
        s.getAttributeNS(
          "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
          "id",
        ),
    );
    const sheet = await xml(
      "xl/" + rel.getAttribute("Target").replace(/^\/?xl\//, ""),
    );
    result[name] = [...sheet.getElementsByTagNameNS("*", "row")].map((row) => {
      const cells = [];
      for (const c of row.getElementsByTagNameNS("*", "c")) {
        const t = c.getAttribute("t"),
          raw = c.getElementsByTagNameNS("*", "v")[0]?.textContent;
        cells[c.getAttribute("r").charCodeAt(0) - 65] =
          t === "s"
            ? strings[raw]
            : t === "inlineStr"
              ? c.textContent
              : raw && (t === "n" || !t)
                ? Number(raw)
                : raw;
      }
      return cells;
    });
  }
  return result;
}
document.getElementById("excel").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const v = start("Excel nội bộ");
  try {
    const data = await readExcel(file);
    if (revision === v) connect(data, "Excel nội bộ");
  } catch (err) {
    if (revision === v) priceError("Không đọc được file HDT v2. " + err.message);
  }
  e.target.value = "";
};

let phase = 1,
  current,
  saved = [];
function setup(p) {
  phase = p;
  $("one").className = p === 1 ? "on" : "";
  $("three").className = p === 3 ? "on" : "";
  if (db) return setCatalog(p);
  $("inv").innerHTML = (
    p === 1
      ? [
          [8, "GoodWe GW8000-ES-C10", 22000],
          [5, "Hybrid minh họa 5 kW", 15000],
          [6, "GoodWe GW6000-ES-C10", 18000],
          [8, "Solis S6-EH1P8K-L-PLUS", 21000],
          [10, "GoodWe GW10K-ES-C10", 27000],
        ]
      : [
          [10, "GoodWe GW10K-ET-20", 33000],
          [12, "Solis S6-EH3P12K02-NV-YD-L", 37000],
        ]
  )
    .map(
      ([k, n, c]) =>
        '<option value="' +
        c +
        '" data-kw="' +
        k +
        '">' +
        n +
        " · " +
        k +
        " kW</option>",
    )
    .join("");
  $("cab").innerHTML = [0, 1]
    .map(
      (i) =>
        '<option value="' +
        ((p === 1 ? 3400 : 4900) + i * 1200) +
        '">Tủ ' +
        p +
        " pha · " +
        (i ? "Mở rộng" : "Tiêu chuẩn") +
        "</option>",
    )
    .join("");
  if (p === 3) $("bat").value = "0";
  $("bat").disabled = p === 3;
  refresh();
}
const nameOf = (id) => escapeText($(id).selectedOptions[0]?.text || "Chưa chọn");
function quoteLines(q, kw, inv, bat, count, issues, preview) {
  const b = +bat.value * count, scale = v("group");
  const cost = (x) => Math.round(x * 1000 * scale),
    override = (id, x) => {
      if (!preview) $(id).placeholder = num(cost(x));
      return $(id).value === "" ? cost(x) : v(id);
    };

  const lines = db
    ? realLines(q, kw, issues, inv, bat, count, preview)
    : [
        ["Tấm pin × " + q, cost(q * (v("panel") === 625 ? 1520 : 1490))],
        ["Biến tần", cost(+inv.value)],
        [
          "Lưu trữ" + (b ? " × " + count : ""),
          cost(b ? count * (+bat.value === 16.07 ? 30000 : +bat.value === 10 ? 18555 : 28500) : 0),
        ],
        ["Tủ điện", cost(v("cab"))],
        ["Khung giàn", v("roof") ? override("rack", kw * v("roof")) : 0],
        ["Dây và phụ kiện", override("wire", kw * 410)],
        ["Nhân công", override("labor", kw * 600)],
        ["Vận chuyển · " + num(v("km")) + " km", cost(v("km") * 16)],
        ["Chiết khấu", -v("disc")],
      ];
  const length = v("dcLength"), price = v("dcPrice");
  const incomplete = (length > 0 && !$("dcPrice").value) || (price > 0 && !length);
  if (incomplete) issues.push("Nhập đủ chiều dài và giá bán dây DC hoặc để trống cả hai ô.");
  lines.splice(6,0,["Dây DC · " + num(length) + " m", incomplete ? null : Math.round(length * price)]);
  lines.splice(9,0,["Hạng mục khác",v("extraFee")]);
  return lines;
}
function calc() {
  if (db && (!$("panel").options.length || !$("inv").options.length))
    return refresh();
  $("nb").disabled = !v("bat");
  $("rack").disabled = !v("roof");
  const q = v("qty"),
    kw = (q * v("panel")) / 1000,
    k = +$("inv").selectedOptions[0].dataset.kw,
    b = v("bat") * v("nb"),
    range = pvRange($("inv").selectedOptions[0]);
  $("kw").textContent = num(kw) + " kWp";
  $("bars").innerHTML = q <= 24 && q > 0 ? "<i></i>".repeat(Math.floor(q)) : "";
  $("warn").textContent =
    (!db && phase === 3 ? "Bản thử chưa ghép pin cho hệ 3 pha. " : "") +
    (range.defaultMin ? "Trần PV theo bảng HDT " + num(range.max) + " kWp. Mức tối thiểu 100% do app giả định. " : range.invalid ? "Kiểm tra thông số PV trong bảng HDT. " : range.assumed ? "Tạm tính DC/AC 100–130%, chưa có giới hạn riêng. " : "PV theo cài đặt " + num(range.min) + "–" + num(range.max) + " kWp. ") +
    (outside(kw, range)
      ? "Kiểm tra lại tỷ lệ dàn pin và biến tần. "
      : "") +
    "Chưa kiểm tra chuỗi pin, tải và tương thích.";
  if (db) {
    const entries = ["panel", "inv", "bat"]
      .map((id) => db.map.get(selected(id)))
      .filter(Boolean);
    const notes = [...new Set(entries.map((e) => e.age).filter(Boolean))];
    if (entries.some((e) => e.d[9] !== "Đã xác minh"))
      notes.push("Thông số chưa xác minh");
    if (
      v("bat") &&
      !db.pairs.some(
        (r) => r[0] === selected("inv") && r[1] === selected("bat"),
      )
    )
      notes.push("Chưa xác nhận cặp biến tần và pin");
    if (notes.length)
      $("warn").textContent =
        "Dự toán sơ bộ · " + notes.join(" · ") + ". " + $("warn").textContent;
  }
  const issues = [];
  if (guided && underSized(k)) issues.push("Biến tần chưa đủ cho tải đã nhập");
  if (guided && backupRequired() && !b) issues.push("Cần pin lưu trữ để dự phòng");
  if (!range.assumed && outside(kw, range)) issues.push("Dàn pin ngoài giới hạn đã đặt cho model");
  const lines = quoteLines(q, kw, $("inv").selectedOptions[0], $("bat").selectedOptions[0], v("nb"), issues, false);
  const forecast = estimate(kw, b);
  let sum = lines.reduce((s, r) => s + r[1], 0),
    valid =
      !issues.length &&
      (!guided || !!forecast) &&
      [...document.querySelectorAll("article input:not(#needs input)")].every(
        (x) => x.disabled || x.validity.valid,
      ) &&
      ["qty", "km", "nb"].every((id) => $(id).disabled || $(id).value !== "") &&
      sum >= 0 &&
      Number.isSafeInteger(sum);
  const ready = guided ? !!forecast : q > 0 && $("qty").validity.valid &&
    (!v("bat") || (v("nb") > 0 && $("nb").validity.valid));
  const missing = lines.filter(([,x]) => x === null).map(([label]) => label);
  const known = lines.filter(([,x]) => x > 0);
  const subtotal = known.reduce((acc,[,x]) => acc + x, 0);
  const checks = issues.filter(x => !x.includes(" · Thiếu đơn giá") && !x.includes(" · Chưa có tỷ lệ"));
  const partial = db && ready && (missing.length || !$("km").value) &&
    checks.every(x => x.startsWith("Nhập km")) && subtotal > 0 && Number.isSafeInteger(subtotal) &&
    [...custom,"km"].every(id => $(id).disabled || $(id).validity.valid);
  const title = valid ? "Dự toán sơ bộ gồm VAT" : partial ? "Tạm tính trước chiết khấu" : "Cấu hình hệ thống";
  $("priceTitle").textContent = title;
  if (db) $("footnote").textContent = valid ? title : partial ? "Tạm tính một phần" : "Chưa có tổng giá";
  $("total").textContent = $("bottom").textContent = valid ? money(sum)
    : partial ? money(subtotal) : !ready ? "Kiểm tra đầu vào" : checks.some(x => !x.startsWith("Nhập km")) ? "Cần kiểm tra" : "Chưa đủ giá";
  $("surveyForm").hidden = !(db && guided && ready);
  $("issue").hidden = !!db && !valid;
  const specs = [
    ["Điện lưới", phase + " pha"],
    ["Dàn pin mặt trời", q + " tấm · " + num(kw) + " kWp"],
    ["Biến tần", k + " kW"],
    ["Pin lưu trữ", b ? v("nb") + " bộ · " + num(b) + " kWh" : "Không dùng"],
  ];
  const desc = specs.map(([label,value]) => label + " " + value).join(" · ");
  $("summary").innerHTML = (guided && !chosen ? "<small>Cấu hình đang chọn · Chưa có đề xuất</small>" : "") +
    specs.map(([label,value]) => '<div class="row"><span>' + label + '</span><b>' + value + '</b></div>').join("");
  if (!ready) $("summary").textContent = "";
  if (guided && reason) checks.unshift(reason);
  if (missing.length && ready) checks.push("Chưa có giá bán cho " + missing.join(", ") + ".");
  if (!ready && !reason) checks.unshift("Kiểm tra nhu cầu và số lượng thiết bị.");
  if (!ready) checks.splice(1);
  $("lines").innerHTML = (valid ? lines.filter(([,x],i) => x || (i !== 6 && i !== 9)) : partial ? known : [])
    .map(([label,x]) => '<div class="row"><span>' + escapeText(label) + "</span><b>" + money(x) + "</b></div>").join("");
  if (!valid) $("lines").innerHTML +=
    (partial ? "<strong>Chưa phải giá trọn gói</strong>" : "") +
    (checks.length ? "<ul>" + checks.map(x => "<li>" + escapeText(x) + "</li>").join("") + "</ul>"
      : "Kiểm tra số lượng, quãng đường, giá bán và chiết khấu.");
  const quote = HDT.capture(lines, valid, q, kw, k, b, sum);
  current = valid
    ? {
        quote,
        sum,
        desc,
        forecast,
        parts: [
          q + " × " + nameOf("panel"),
          nameOf("inv"),
          (b ? v("nb") + " × " : "") + nameOf("bat"),
          nameOf("cab"),
          nameOf("roof"),
        ],
      }
    : null;
  $("save").disabled = !valid;
  const advising = ready && proposals.length && matchesProposal();
  $("consult").hidden = !advising;
  $("consult").textContent = proposals.length > 1 ? "So sánh 2 phương án cho khách" : "Xem đề xuất cho khách";
  $("show").disabled = !valid && !advising;
  $("show").textContent = advising ? $("consult").textContent : "Xem cấu hình đang chọn";
  $("msg").textContent = "";
}
function list() {
  $("saved").innerHTML =
    saved
      .map(
        (a, i) =>
          '<div class="row"><div><b>PA ' +
          (i + 1) +
          " · " +
          money(a.sum) +
          "</b><small>" +
          a.desc +
          (a.forecast ? " · " + a.forecast : "") +
          '</small></div><button data-print="' +
          i +
          '">Xuất</button><button data-remove="' +
          i +
          '">Xóa</button></div>',
      )
      .join("") +
    (saved.length
      ? '<button class="primary" id="compare">So sánh đã lưu (' +
        saved.length +
        "/3)</button>"
      : "");
  if (saved.length) $("compare").onclick = () => display(saved);
}
function display(arr) {
  $("cards").innerHTML = arr
    .map(
      (a, i) =>
        "<section><h2>Phương án " +
        (i + 1) +
        " · " +
        a.desc +
        "</h2>" +
        a.parts.join("<br>") +
        (a.forecast ? "<p>" + a.forecast + "</p>" : "") +
        "<p>Tổng đầu tư đã gồm VAT</p><strong>" +
        money(a.sum) +
        "</strong>" +
        (i
          ? "<p>So với PA 1 &nbsp; " +
            (a.sum > arr[0].sum ? "+" : "") +
            money(a.sum - arr[0].sum) +
            "</p>"
          : "") +
        "</section>",
    )
    .join("");
  $("dlg").showModal();
}
$("one").onclick = () => setup(1);
$("three").onclick = () => setup(3);

document.onclick = (e) => {
  const t = e.target.dataset;
  if (t.n) {
    $("qty").value = Math.min(200, Math.max(1, v("qty") + Number(t.n)));
    calc();
  }
  if (t.print != null) HDT.open(saved[t.print].quote);
  if (t.remove != null) {
    saved.splice(+t.remove, 1);
    list();
  }
};
$("reset").onclick = () => {
  [...custom, "disc"].forEach((id) => ($(id).value = ""));
  refresh();
};
$("save").onclick = () => {
  if (
    saved.length === 3 ||
    saved.some((a) => JSON.stringify(a) === JSON.stringify(current))
  ) {
    $("msg").textContent = "Hãy đổi cấu hình hoặc xóa bớt phương án.";
    return;
  }
  saved.push(current);
  list();
  $("msg").textContent = "Đã lưu trong phiên này. Đổi cấu hình để so sánh.";
};
function matchesProposal() {
  return guided && chosen && chosen.n === v("qty") && chosen.inv === $("inv").value &&
    chosen.bat === $("bat").selectedIndex && chosen.storage === v("bat") * v("nb");
}
// Only expose complete selling totals. Reprice at opening so edits to fees and discounts are reflected.
function customerTotal(plan) {
  const inv = Array.from($("inv").options).find(o => o.value === plan.inv);
  const bat = $("bat").options[plan.bat];
  const kw = plan.n * v("panel") / 1000;
  if (!inv || !bat || !$("km").value || ["km",...custom,"disc"].some(id =>
      !$(id).disabled && !$(id).validity.valid)) return null;
  const issues = [];
  const lines = quoteLines(plan.n,kw,inv,bat,plan.count,issues,true);
  const total = lines.reduce((sum,[,value]) => sum + value,0);
  return !issues.length && lines.every(([,x]) => Number.isFinite(x)) &&
    Number.isSafeInteger(total) && total > 0 ? total : null;
}
function presentPlans() {
  if (!guided || !proposals.length || !demand) return;
  const average = demand.before / 12;
  const plans = proposals.map((p,i) => ({
    title: i ? "Ưu tiên ban đêm" : proposals.length === 1 ? "Đề xuất" : "Kinh tế",
    panels: p.n, power: p.power, storage: p.storage, count: p.count,
    rate: p.rate, saving: p.saving, enough:p.enough, total: customerTotal(p)
  }));
  const row = (label,format,cls="") => '<tr class="' + cls + '"><th scope="row">' +
    label + '</th>' + plans.map(p => '<td>' + format(p) + '</td>').join("") + '</tr>';
  const cash = x => money(Math.round(x));
  const pending = plans.some(p => p.total === null);
  $("briefBody").innerHTML =
    '<div class="baseline">' + (db ? "" : "<b>Minh họa · </b>") +
    'Tiền điện trung bình hiện tại<strong>' + cash(average) + '/tháng</strong>' +
    phase + ' pha · Ban ngày ' + v("day") + '% · Ban đêm ' + (100-v("day")) + '%</div>' +
    '<table aria-label="Dự toán sơ bộ"><thead><tr><th scope="col">Hạng mục</th>' +
    plans.map(p => '<th scope="col">' + p.title + '</th>').join("") + '</tr></thead><tbody>' +
    row("Dàn pin",p => num(p.panels*v("panel")/1000) + ' kWp<small>' + p.panels + ' × ' + v("panel") + ' W</small>') +
    row("Biến tần",p => p.power + " kW") +
    row("Lưu trữ",p => p.storage ? num(p.storage) + ' kWh<small>' + p.count + ' bộ</small>' : "Không dùng") +
    row("Đầu tư gồm VAT",p => p.total ? cash(p.total) : "Chờ báo giá","investment") +
    row("Giảm tiền điện cả năm",p => pct(p.rate),"benefit") +
    row("Tiết kiệm/tháng",p => cash(p.saving),"benefit") +
    row("Còn trả/tháng",p => cash(average-p.saving)) +
    row("Hoàn vốn đơn giản",p => p.total && p.saving > 0 ?
      num(Math.round(p.total / (12*p.saving)*10)/10) + " năm" : "—") +
    '</tbody></table><p>' + (pending ? "Sẽ tính thời gian hoàn vốn khi có giá trọn gói. " : "") +
    plans.filter(p => !p.enough).map(p => p.title + " chưa đủ sản lượng theo mức dự phòng đã đặt. ").join("") +
    'Số tiền mỗi tháng là trung bình cả năm. Ước tính phụ thuộc thời tiết và cách dùng điện. ' +
    'Hoàn vốn chưa tính lãi vay, bảo trì và suy hao. Cấu hình cần xác nhận kỹ thuật.</p>';
  $("brief").showModal();
  $("brief").scrollTop = 0;
}
$("consult").onclick = presentPlans;
$("briefClose").onclick = () => $("brief").close();
$("show").onclick = () => matchesProposal() ? presentPlans() : display([current]);
$("close").onclick = () => $("dlg").close();
$("jump").onclick = () => $("result").scrollIntoView();
let guided = true,
  chosen = null,
  demand = null,
  reason = "";
const pct = (x) => num(Math.round(x * 1000) / 10) + "%",
  days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
let readings = {}, averageOnly = false, periodDrafts = {};
function reading(id, fromKwh) {
  const cash = $(id), energy = $(id + "Kwh");
  const raw = (fromKwh ? energy : cash).value.trim();
  const clean = raw.replace(/\s/g, "");
  // While typing VND, a separator may temporarily have four digits after it.
  const value = !fromKwh ? Number(clean.replaceAll(".", "")) : /^\d{1,3}(\.\d{3})+(,\d*)?$/.test(clean)
    ? Number(clean.replaceAll(".", "").replace(",", "."))
    : Number(clean.replace(",", "."));
  const valid = raw && /^[0-9.,]+$/.test(clean) && value > 0 &&
    Number.isFinite(value) && (fromKwh || Number.isInteger(value));
  const amount = valid ? (fromKwh ? TaiChinh.tienDien(value, tariff) : value) : 0;
  const kwh = fromKwh ? value : units(amount);
  const ok = amount > 0 && amount <= 1e10 && kwh > 0;
  if (!fromKwh && ok) {
    const right = cash.value.slice(cash.selectionStart).replace(/\D/g, "").length;
    cash.value = num(value);
    let pos = cash.value.length, remaining = right;
    while (pos && remaining) {
      if (cash.value[--pos] !== ".") remaining--;
    }
    cash.setSelectionRange(pos, pos);
  }
  (fromKwh ? cash : energy).value = ok ? num(fromKwh ? Math.round(amount) : Math.round(kwh * 10) / 10) : "";
  readings[id] = ok ? {amount, kwh, fromKwh} : null;
}
function period(single) {
  if (single === averageOnly) return;
  periodDrafts[averageOnly] = {
    cash: $("summer").value, energy: $("summerKwh").value, reading: readings.summer
  };
  const draft = periodDrafts[single];
  if (draft) {
    $("summer").value = draft.cash;
    $("summerKwh").value = draft.energy;
    readings.summer = draft.reading;
  } else if (single && readings.winter) {
    const kwh = readings.summer ? (readings.summer.kwh + readings.winter.kwh) / 2 : readings.winter.kwh;
    $("summerKwh").value = num(Math.round(kwh * 10) / 10);
    reading("summer", true);
  } else if (!single) {
    $("summer").value = $("summerKwh").value = "";
    readings.summer = null;
  }
  averageOnly = single;
  $("winterFields").hidden = single;
  $("hotCash").textContent = single ? "Tiền (đ/tháng)" : "Hè · Tiền (đ)";
  $("hotUnits").textContent = single ? "Số điện (kWh/tháng)" : "Hè · Số điện (kWh)";
  $("periodNote").textContent = single ? "Dùng cùng mức tiêu thụ cho cả 12 tháng." : "Mùa hè tháng 4–9, còn lại tính theo mùa đông.";
  for (const id of ["seasonal","average"]) {
    const active = (id === "average") === single;
    $(id).classList.toggle("on", active);
    $(id).setAttribute("aria-pressed", String(active));
  }
  refresh();
}
$("average").onclick = () => period(true);
$("seasonal").onclick = () => period(false);
function units(cash) {
  let n = 0,
    rest = cash / (1 + tariff.vat);
  for (const t of tariff.bac) {
    let delta = Math.min(t.den - n, rest / t.gia);
    n += delta;
    rest -= delta * t.gia;
    if (rest <= 0) break;
  }
  return n;
}
// Keep the app's monthly yield. Hourly data supplies only the fraction above AC capacity.
function production(kw, power) {
  let clipped = 0, gross = 0;
  const threshold = 1000 * power / (kw * 0.8);
  const monthly = TaiChinh.sanLuongThang(kw, sun, 0.8).map((kwh, i) => {
    const {bins, energy} = hdtGTI[i];
    let excess = 0;
    for (const [w,h] of bins) {
      if (w <= threshold) break;
      excess += (w - threshold) * h;
    }
    const loss = kwh * excess / energy;
    gross += kwh;
    clipped += loss;
    return kwh - loss;
  });
  return {monthly, clipped, gross};
}
// Size against annual average daily yield, including clipping. Limit nightly
// discharge before averaging so unused winter capacity is never charged twice.
const usableFraction = 0.9 * 0.9, storageEfficiency = 0.9;
let reservePercent = 10;
function energyBudget(bat) {
  const year = days.reduce((sum,n) => sum+n,0);
  const direct = demand.load.reduce((sum,x) => sum+x*demand.day,0) / year;
  const delivered = demand.load.reduce((sum,x,i) =>
    sum + Math.min(x*(1-demand.day), bat*usableFraction*days[i]),0) / year;
  const charge = delivered / storageEfficiency;
  return {direct, charge, required:(direct+charge)*(1+reservePercent/100), year};
}
function model(kw, bat, power, pv = production(kw, power)) {
  const { day, load, before } = demand;
  let night = 0;
  const grid = pv.monthly.map((prod, i) => {
    const used = TaiChinh.tuDung(prod, load[i], day, bat * usableFraction, storageEfficiency, days[i]);
    night += used - Math.min(prod, load[i] * day);
    return TaiChinh.tienDien(Math.max(0, load[i] - used), tariff);
  });
  const after = grid.reduce((s, x) => s + x, 0);
  const budget = energyBudget(bat);
  budget.output = (pv.gross-pv.clipped)/budget.year;
  budget.enough = budget.output + 1e-9 >= budget.required;
  return {grid, night, budget, clipped:pv.clipped, gross:pv.gross, rate:1-after/before, saving:(before-after)/12};
}
const backupRequired = () => v("backup") === 1;
const underSized = power => v("backup") !== 0 && power * 0.8 + 1e-9 < v("peak");
let preferNight = false, proposals = [];
$("economy").onclick = () => { preferNight = false; refresh(); };
$("nightPlan").onclick = () => { preferNight = true; refresh(); };
// For maximum savings, compare each extension with the same equipment at the
// largest whole-panel array within 130%. Never use a missing price as zero.
function maximumPlans(candidates, years, sizeByLoad) {
  const standard = candidates.filter(p => p.ratio <= 1.3 + 1e-9);
  if (!standard.length) return [];
  const power = sizeByLoad ? standard.reduce((min,p) => Math.min(min,p.power),Infinity) : null;
  const key = p => JSON.stringify([p.inv,p.bat,p.count]);
  const base = new Map();
  for (const p of standard) {
    if (power && power !== p.power) continue;
    const id = key(p);
    if (!base.has(id) || base.get(id).n < p.n) base.set(id,p);
  }
  return candidates.filter(p => {
    if (power && power !== p.power) return false;
    if (p.ratio <= 1.3 + 1e-9) return true;
    if (!years || p.assumed || !Number.isFinite(p.price)) return false;
    const ref = base.get(key(p));
    if (!ref || !Number.isFinite(ref.price)) return false;
    const annual = (p.saving - ref.saving) * 12;
    const delta = p.price - ref.price;
    if (annual <= 0 || delta > years * annual) return false;
    p.extraYears = Math.max(0,delta/annual);
    return true;
  });
}
function refresh() {
  proposals = [];
  $("consult").hidden = $("plans").hidden = true;
  const peak = v("peak");
  const sizeHint = peak > 0
    ? "Với tải " + num(peak) + " kW, app chọn biến tần từ " + num(Math.ceil(peak * 125) / 100) + " kW (tải tối đa 80%)."
    : "Nhập tổng công suất các thiết bị chạy cùng lúc.";
  $("loadRule").textContent = !v("backup")
    ? "Có thể chọn biến tần nhỏ hơn tải. Khi dùng nhiều điện, lưới cấp phần thiếu. Không yêu cầu dự phòng."
    : backupRequired()
      ? "Chỉ tính thiết bị cần chạy khi mất điện. App sẽ chọn thêm pin lưu trữ. " + sizeHint
      : sizeHint + " Không yêu cầu dự phòng khi mất điện.";
  $("light").textContent = "Ban ngày " + v("day") + "%";
  $("night").textContent = "Ban đêm " + (100 - v("day")) + "%";
  if (db && (!$("panel").options.length || !$("inv").options.length)) {
    $("surveyForm").hidden = true;
    $("priceTitle").textContent = "Cấu hình hệ thống";
    $("lines").textContent = $("needResult").textContent =
      "Cần tấm pin và biến tần đúng pha có giá. Kiểm tra Sử dụng ở THIET_BI cột L, công suất và mức mua.";
    $("kw").textContent =
      $("summary").textContent =
      $("warn").textContent =
      $("months").textContent =
      $("bars").textContent =
        "";
    $("report").hidden = true;
    $("total").textContent = $("bottom").textContent = "Chưa có giá";
    $("issue").disabled = $("save").disabled = $("show").disabled = true;
    current = null;
    chosen = demand = null;
    return;
  }

  chosen = null;
  demand = null;
  reason = "";
  if (!guided) return calc();
  const day = v("day") / 100;
  const hot = readings.summer, cold = averageOnly ? hot : readings.winter;
  const seasons = averageOnly ? [["TB", hot]] : [["Hè", hot], ["Đông", cold]];
  $("usage").innerHTML = seasons.filter(([,r]) => r).map(([label,r]) =>
    '<div class="row"><b>' + label + '</b><span>Ngày ' +
    num(Math.round(r.kwh * day / 3) / 10) + ' kWh</span><span>Đêm ' +
    num(Math.round(r.kwh * (1-day) / 3) / 10) + ' kWh</span></div>'
  ).join("") + (hot || cold ? "<small>Trung bình mỗi ngày, tính theo tháng 30 ngày.</small>" : "");
  $("peak").placeholder = backupRequired() ? "Bắt buộc" : "Nếu biết";
  $("peakLabel").textContent = backupRequired() ? "Tải khi mất điện (kW)" : "Tải đồng thời (kW)";
  if (!hot || !cold) reason = "Nhập tiền hoặc số điện " +
    (averageOnly ? "trung bình tháng." : !hot && !cold ? "cho từng mùa." : !hot ? "mùa hè." : "mùa đông.");
  else if (backupRequired() && !(v("peak") > 0)) reason = "Nhập tổng công suất thiết bị cần chạy khi mất điện (kW).";
  else if (!$("peak").validity.valid) reason = "Kiểm tra công suất tải (kW).";
  else if (!$("limit").validity.valid) reason = "Giới hạn mái từ 1 đến 200 tấm hoặc để trống.";
  if (reason) return calc();
  const months = days.map((_,i) => i >= 3 && i <= 8 ? hot : cold);
  demand = {
    day, load: months.map(r => r.kwh),
    before: 6 * (hot.amount + cold.amount),
    cost: months.map(r => r.amount),
  };
  const rates = new Map(), yields = new Map();
  let list = [];
  const target = v("goal") / 100;
  const priceReady = $("km").value !== "" && ["km",...custom,"disc"].every(id =>
    $(id).disabled || $(id).validity.valid);
  for (const inv of $("inv").options) {
    const power = Number(inv.dataset.kw);
    const range = pvRange(inv);
    if (db?.map.get(inv.dataset.key)?.d[5] === "Độc lập") continue;
    if (underSized(power)) continue;
    for (let n = 1; n <= (v("limit") || 200); n++) {
      const kw = (n * v("panel")) / 1000;
      if (outside(kw, range)) continue;
      for (const bat of $("bat").options) {
        const cap = +bat.value;
        if (backupRequired() && !cap) continue;
        if (!db && cap && phase === 3) continue;
        const pair = db && cap && single(db.pairs.filter(r => r[0] === inv.dataset.key && r[1] === bat.dataset.key));
        const maxCount = cap ? Math.min(10, pair?.[3] || 2) : 1;
        for (let count = 1; count <= maxCount; count++) {
          if (db && !pairOK(inv, bat, count)) continue;
          const storage = cap * count, group = n + "/" + power, key = group + "/" + storage;
          if (!yields.has(group)) yields.set(group, production(kw,power));
          if (!rates.has(key)) rates.set(key, model(kw,storage,power,yields.get(group)));
          const {rate,saving,clipped,night,budget} = rates.get(key);
          const lines = quoteLines(n, kw, inv, bat, count, [], true);
          const total = lines.reduce((sum, [, value]) => sum + value, 0);
          const price = priceReady && lines.every(([, x]) => Number.isFinite(x)) && Number.isSafeInteger(total) && total > 0 ? total : Infinity;
          list.push({
            enough:budget.enough, sale:lines[1][1] ?? Infinity, saving, clipped, night:Math.round(night * 1000),
            n, price, ratio:kw / power, assumed:range.assumed, distance: Math.abs(kw / power * 100 - range.ratio),
            rate,
            storage,
            count,
            power,
            inv: inv.value,
            bat: bat.index,
            ok: rate >= target - 1e-9,
          });
        }
      }
    }
  }
  const byLoad = v("backup") !== 0 && v("peak") > 0;
  if (target === 1) list = maximumPlans(list,v("pvYears"),byLoad);
  // Keep the best available partial proposal when the roof/model prevents sizing.
  // Never drop a reachable bill goal just to show a smaller battery with more reserve.
  const meetsTarget = list.some(p => p.ok);
  const sized = list.filter(p => p.enough && (!meetsTarget || p.ok));
  if (sized.length) list = sized;
  // Among qualifying offers compare full selling totals before equipment sizes.
  const tie = (a,b) => a.price - b.price || a.n - b.n || a.storage - b.storage ||
    a.power - b.power || a.distance - b.distance;
  list.sort((a,b) => Number(b.ok) - Number(a.ok) ||
    (!a.ok && Math.abs(b.rate-a.rate) > 1e-9 ? b.rate-a.rate : 0) || tie(a,b));
  const economy = list[0];
  const night = list.reduce((best,x) =>
    (!economy.ok || x.ok) && (x.night > best.night ||
      (x.night === best.night && (x.rate > best.rate + 1e-9 ||
        (Math.abs(x.rate-best.rate) < 1e-9 && tie(x,best) < 0)))) ? x : best, economy);
  $("plans").hidden = !economy || night.night <= economy.night;
  if (economy) proposals = $("plans").hidden ? [economy] : [economy,night];
  const useNight = preferNight && !$("plans").hidden;
  chosen = useNight ? night : economy;
  for (const id of ["economy","nightPlan"]) {
    const active = (id === "nightPlan") === useNight;
    $(id).classList.toggle("on",active);
    $(id).setAttribute("aria-pressed",String(active));
  }
  if (!chosen) {
    reason =
      "Chưa có bộ phù hợp tải và giới hạn mái trong danh mục. Kiểm tra lại hoặc chuyển sang tự chọn.";
    return calc();
  }
  $("qty").value = chosen.n;
  $("inv").value = chosen.inv;
  $("bat").selectedIndex = chosen.bat;
  $("nb").value = chosen.count;
  calc();
}
function estimate(kw, bat) {
  $("report").hidden = true;
  $("months").textContent = "";
  if (!guided) return null;
  if (!chosen || !demand) {
    $("needResult").textContent = reason;
    return null;
  }
  if (
    !$("qty").validity.valid ||
    !v("qty") ||
    (v("bat") && (!v("nb") || !$("nb").validity.valid))
  ) {
    $("needResult").textContent = "Kiểm tra số lượng thiết bị.";
    return null;
  }
  const f = model(kw, bat, +$("inv").selectedOptions[0].dataset.kw),
    same = matchesProposal();
  const text =
    "Giảm " +
    pct(f.rate) +
    " cả năm · " +
    money(Math.round(f.saving)) +
    "/tháng";
  const goal =
    v("goal") === 100
      ? ""
      : f.rate + 1e-9 < v("goal") / 100
        ? "Chưa đạt mục tiêu " + v("goal") + "%."
        : "Đạt mục tiêu " + v("goal") + "%.";
  const out =
    (v("limit") && v("qty") > v("limit")) ||
    (backupRequired() && !bat) || underSized(+$("inv").selectedOptions[0].dataset.kw);
  const {direct,charge,required,output,enough} = f.budget;
  const daily = x => num(Math.round(x*100)/100);
  const sizingText = "Trung bình năm · " + daily(direct) + " kWh dùng ban ngày + " +
    daily(charge) + " kWh nạp bù, cộng " + num(reservePercent) + "% dự phòng. " +
    "Cần " + daily(required) + " kWh/ngày, dàn pin dự kiến tạo " + daily(output) + " kWh/ngày.";
  const nightLoad = demand.load.reduce((sum,x) => sum+x,0) * (1-demand.day);
  $("needResult").innerHTML =
    "<small>" +
    (same ? "App đề xuất" : "Đã chỉnh tay") +
    " · Dàn pin " +
    num(kw) +
    " kWp</small><br><b>" +
    v("qty") +
    " tấm · Biến tần " +
    $("inv").selectedOptions[0].dataset.kw +
    " kW · " +
    (bat ? "Pin lưu trữ " + num(bat) + " kWh" : "Không lưu trữ") +
    "</b><br><small>" + nameOf("inv") + (bat ? " · " + v("nb") + " × " + nameOf("bat") : "") +
    "</small><p>" +
    text +
    "</p><p>" + sizingText +
    (enough ? "" : " <b>Chưa đủ sản lượng theo mức dự phòng đã đặt.</b>") +
    "</p><p>" +
    (nightLoad > 0 ? "Pin đáp ứng khoảng " + pct(f.night / nightLoad) + " nhu cầu điện đêm cả năm.</p><p>" : "") +
    (v("backup") === 2 && !v("peak") ? "Chưa xét tải đồng thời. " : "") +
    goal +
    (out ? " Kiểm tra giới hạn mái hoặc công suất tải." : "") +
    (backupRequired() ? " Kiểm tra cổng dự phòng và dòng xả pin." : "") +
    (same && v("goal") === 100 ? (chosen.extraYears != null
      ? " Vượt 130% · Hoàn vốn phần tăng thêm khoảng " + num(Math.round(chosen.extraYears*10)/10) + " năm."
      : " Dàn pin trong ngưỡng 130% công suất biến tần.") : "") +
    (same && !Number.isFinite(chosen.price) ? " Chưa đủ giá để tối ưu chi phí." : "") +
    "</p><small>Ước tính • Chưa xác minh kỹ thuật</small>" +
    (same ? "" : '<button id="restore">Dùng lại đề xuất</button>');
  if (!same) $("restore").onclick = refresh;
  $("months").innerHTML =
    "<p>Cắt đỉnh ước tính " + num(Math.round(f.clipped*10)/10) + " kWh/năm (" + pct(f.clipped/f.gross) + ").</p>" +
    "<small>Điện lưới còn trả · Tỷ lệ giảm tiền</small>" +
    f.grid
      .map(
        (g, i) =>
          '<div class="row">Tháng ' +
          (i + 1) +
          "<span>" +
          money(Math.round(g)) +
          " · " +
          pct(1 - g / demand.cost[i]) +
          "</span></div>",
      )
      .join("");
  $("report").textContent = text + (out ? " • Vượt giới hạn" : "");
  $("report").hidden = false;
  return out ? null : text;
}
function mode(flag) {
  guided = flag;
  $("needs").hidden = !flag;
  $("auto").className = flag ? "on" : "";
  $("manual").className = flag ? "" : "on";
  refresh();
}
$("auto").onclick = () => mode(true);
$("manual").onclick = () => mode(false);
for (const id of ["summer", "winter", "summerKwh", "winterKwh"]) $(id).onfocus = () => $(id).select();
document.oninput = (e) => {
  const x = e.target;
  if (x.closest("dialog, #surveyForm")) return;
  if (x.closest("#seasonFields")) reading(x.id.replace("Kwh", ""), x.id.endsWith("Kwh"));
  const automatic = matchesProposal();
  if (x.closest("#needs") || ["panel", "group", "roof"].includes(x.id) ||
      (automatic && ["km","cab",...custom,"disc"].includes(x.id))) refresh();
  else calc();
};

async function boot() {
  const reserve = $("pvReserve");
  try {
    const stored = localStorage.getItem("hdt-pv-reserve");
    if (stored !== null && stored.trim() && +stored >= 0 && +stored <= 100)
      reservePercent = +stored;
  } catch {}
  reserve.value = reservePercent;
  reserve.onchange = () => {
    if (reserve.value === "" || !reserve.validity.valid) {
      reserve.value = reservePercent;
      return;
    }
    reservePercent = Number(reserve.value);
    try { localStorage.setItem("hdt-pv-reserve",String(reservePercent)); } catch {}
    if (guided && !document.querySelector("main").hidden) refresh();
  };
  try {
    const years = localStorage.getItem("hdt-pv-years");
    if (["0","3","5","7","10"].includes(years)) $("pvYears").value = years;
  } catch {}
  $("pvYears").onchange = () => {
    try { localStorage.setItem("hdt-pv-years",$("pvYears").value); } catch {}
    if (guided && !document.querySelector("main").hidden) refresh();
  };
  $("settingsOpen").onclick = () => {
    $("pvSettings").hidden = document.querySelector("main").hidden || !$("inv").options.length;
    $("pvModel").replaceChildren(...Array.from($("inv").options, o => new Option(o.text, o.value)));
    $("pvModel").selectedIndex = $("inv").selectedIndex;
    editRange();
    $("settings").showModal();
  };
  $("settingsClose").onclick = () => $("settings").close();
  if (!cloud && location.hostname === "vienquocdat.github.io" &&
      new URLSearchParams(location.search).get("demo") !== "1") {
    location.replace($("cloud").href);
    return;
  }
  if (cloud) {
    $("home").href = "https://vienquocdat.github.io/app-thiet-ke-solar/";
    $("demo").href = $("home").href + "bao-gia-nhanh.html?demo=1";
    $("cloud").hidden = true;
    $("reload").hidden = false;
    $("reload").onclick = loadCloud;
    loadCloud();
  } else {
    const load = async (name) => {
      const r = await fetch("du-lieu/" + name + ".json", { cache: "no-cache" });
      if (!r.ok) throw Error();
      return r.json();
    };
    const [evn, nang] = await Promise.all([
      load("gia-dien-evn"),
      load("nang-khu-vuc"),
    ]);
    tariff = TaiChinh.bangBacThang(evn);
    sun = nang.bang.dong.map((r) => r.gioNangDinh);
    if (!revision) {
      document.querySelector("main").hidden = false;
      document.querySelector("footer").hidden = false;
      priceState("Giá minh họa");
      $("status").textContent = "Đang dùng giá minh họa. Kết nối Google Sheets hoặc đọc file Excel HDT để xuất báo giá.";
      for (const id of ["summer","winter"]) reading(id, false);
      setup(1);
    }
  }
}
HDT.init();
const surveyKey = "hdt-surveys-v1";
const fields = ["day","goal","peak","backup","limit","group","roof","km"];
const surveys = () => JSON.parse(localStorage.getItem(surveyKey) || "[]");
$("surveySave").onclick = () => {
  if ($("surveyForm").hidden) return;
  const record = {
    name: $("surveyName").value.trim() || "Khảo sát",
    time: new Date().toLocaleString("vi-VN"), phase, averageOnly, preferNight,
    input: Object.fromEntries(fields.map(id => [id,$(id).value])),
    usage: ["summer","winter"].map(id => {
      const energy = !!readings[id]?.fromKwh;
      return {energy, raw: $(id + (energy ? "Kwh" : "")).value};
    }),
    panel: selected("panel"), inv: selected("inv"), bat: selected("bat"),
    cab: selected("cab"), qty: v("qty"), nb: v("nb")
  };
  try {
    localStorage.setItem(surveyKey, JSON.stringify([record,...surveys()]));
    $("msg").textContent = "Đã lưu khảo sát trong Lịch sử trên máy này.";
    $("surveyName").value = "";
  } catch {
    $("msg").textContent = "Không lưu được. Kiểm tra quyền và dung lượng lưu trữ trình duyệt.";
  }
};
function openSurvey(r, note) {
  if (!db) return note.textContent = "Cần tải bảng giá HDT trước khi mở.";
  const exists = (id,key) => Array.from($(id).options).some(o => o.dataset.key === key);
  if (!exists("group",r.input.group) || !exists("panel",r.panel) || !exists("bat",r.bat) ||
      !db.codes.some(d => d[0] === r.inv && d[1] === "Biến tần" && +d[4] === r.phase && positive(d[7])) ||
      (r.cab && !db.cabinets.some(c => c[0] === r.cab && +c[2] === r.phase)))
    return note.textContent = "Thiếu nhóm khách hoặc thiết bị đã lưu trong bảng giá. Chưa đổi cấu hình.";
  $("archive").close();
  for (const id of [...custom,"disc"]) $(id).value = "";
  preferNight = !!r.preferNight;
  period(r.averageOnly);
  periodDrafts = {};
  ["summer","winter"].forEach((id,i) => {
    const {energy,raw} = r.usage[i];
    $(id + (energy ? "Kwh" : "")).value = raw;
    reading(id,energy);
  });
  for (const id of fields) $(id).value = r.input[id];
  const pick = id => $(id).selectedIndex = Array.from($(id).options).findIndex(o => o.dataset.key === r[id]);
  pick("panel");
  setup(r.phase);
  if (r.cab) pick("cab");
  mode(true);
  pick("inv");
  pick("bat");
  $("qty").value = r.qty;
  $("nb").value = r.nb;
  $("surveyName").value = r.name;
  calc();
  $("msg").textContent = "Đã mở " + r.name + " theo bảng giá đang tải trong app. Kiểm tra lại tủ điện và chiết khấu.";
  $("result").scrollIntoView();
}
$("archiveOpen").addEventListener("click", () => {
  const box = $("surveys");
  box.replaceChildren();
  try {
    for (const row of surveys()) {
      const button = document.createElement("button"), note = document.createElement("p");
      button.textContent = row.name + " · " + row.time + " · " + row.qty + " tấm";
      button.onclick = () => openSurvey(row,note);
      box.append(button,note);
    }
    if (!box.childElementCount) box.textContent = "Chưa lưu khảo sát.";
  } catch { box.textContent = "Không đọc được khảo sát trên máy."; }
});
boot().catch(() => {
  priceError("Không tải được dữ liệu. Vui lòng kiểm tra kết nối.");
});
