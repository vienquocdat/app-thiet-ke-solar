// Chỉ nhận dữ liệu bán và thông tin được phép in, không lưu danh mục vốn.
const HDT = (() => {
  let latest = null,
    active = null,
    sheet = null;
  const pick = (id) => $(id).selectedOptions[0]?.text || "";
  function capture(lines, valid, q, kw, k, b, sum) {
    const device = (id) => db?.map.get(selected(id))?.d;
    const spec = (id, extra) =>
      [pick(id), device(id)?.[10] || extra].filter(Boolean).join("\n");
    const values = { ...mauHDT.base };
    const org = db?.org || {};
    const demo = !db;
    const company = (key, fallback) => org[key] || fallback;
    const power = num(kw) + " kWp";
    const badge = demo
      ? "BẢN THỬ · GIÁ MINH HỌA"
      : !valid
        ? "BẢN NHÁP · CHƯA CHỐT"
        : "DỰ TOÁN";
    const address = company(
      "Địa chỉ",
      "18/19 Quán Giò, Phường Hạc Thành, Tỉnh Thanh Hoá",
    );
    Object.assign(values, {
      C1: company("Tên pháp lý", "CÔNG TY TNHH HDT SOLAR"),
      C2: address,
      C3: "MST " + company("Mã số thuế", "2803256309"),
      A4: values.A4 + "    •    " + badge,
      C9:
        (device("inv")?.[5] || "Hybrid") +
        " " +
        phase +
        " pha · " +
        power +
        (b ? " · " + num(b) + " kWh" : " · Không lưu trữ"),
      A11: q + " × " + v("panel") + " Wp",
      C11: k + " kW",
      D11: b ? num(b) + " kWh" : "Không",
      F11: valid ? sum : "Chưa chốt",
      C24: valid ? sum + v("disc") : "Chưa chốt",
      G24: v("disc"),
      G25: valid ? sum : "Chưa chốt",
      C26: company("Hiệu lực", 7) + " ngày kể từ ngày lập",
      C27: company("Thi công", 2) + " ngày",
      C28: company(
        "Thanh toán",
        "30% khi ký hợp đồng, 40% khi tập kết vật tư, 30% sau nghiệm thu và chạy thử.",
      ),
      C29: company("Tài khoản ngân hàng", ""),
      C30: [org["Tư vấn viên"], org["Điện thoại"]].filter(Boolean).join(" · "),
      A35:
        valid && !demo
          ? "HDT SOLAR    /    THANH HOÁ    •    Cần xác nhận giá và kỹ thuật trước khi ký."
          : badge + "    •    KHÔNG DÙNG ĐỂ GIAO DỊCH",
    });
    const desc = [
      spec("panel", "Công suất: " + v("panel") + " Wp/tấm"),
      spec("inv", "Công suất: " + k + " kW · " + phase + " pha"),
      b
        ? spec("bat", "Dung lượng: " + num(v("bat")) + " kWh/bộ")
        : "Không sử dụng",
      [
        pick("cab") || "Chưa chọn bộ tủ",
        db?.cabinets.find((r) => r[0] === selected("cab"))?.[4],
      ]
        .filter(Boolean)
        .join("\n"),
      pick("roof"),
      "Dây dẫn, tiếp địa và phụ kiện",
      "Cáp DC chuyên dụng Solar",
      "Lắp đặt và chạy thử",
      $("km").value ? num(v("km")) + " km một chiều" : "Chưa nhập quãng đường",
      "",
    ];
    const units = ["Tấm","Bộ","Bộ","Bộ","kWp","Gói","m","kWp","Gói","Gói"];
    const qty = [q,1,b ? v("nb") : 0,1,v("roof") ? kw : 0,1,v("dcLength"),kw,1,v("extraFee") ? 1 : 0];
    for (let i = 0; i < qty.length; i++) {
      const row = 14 + i, x = i === 8 && !$("km").value ? null : lines[i][1];
      values["C"+row] = desc[i];
      values["D"+row] = units[i];
      if (qty[i]) {
        values["E"+row] = qty[i];
        values["F"+row] = x == null ? "Chưa có giá" : i === 6 ? v("dcPrice") : x / qty[i];
        values["G"+row] = x ?? "—";
      } else if (i === 4 || i === 2) values["H"+row] = i === 4 ? "Khách tự lo" : "Không tính";
    }
    latest = values;
    $("issue").disabled = !(
      q > 0 &&
      Number.isInteger(q) &&
      k > 0 &&
      kw > 0 &&
      v("disc") >= 0 &&
      sum >= 0 &&
      ["qty", "km", "disc", "nb", ...custom].every(
        (id) => $(id).disabled || $(id).validity.valid,
      ) &&
      (!v("bat") || v("nb") > 0)
    );
    $("issue").textContent = demo ? "Xem mẫu · Không xuất file" : valid ? "Lập báo giá HDT" : "Xem bản nháp";
    return values;
  }
  const widths = [58, 176, 484, 80, 74, 154, 166, 172];
  const cols = "ABCDEFGH";
  function draw(values) {
    const canvas = $("paper"),
      ctx = canvas.getContext("2d"),
      width = widths.reduce((a, b) => a + b);
    const total = [],
      heights = [];
    const font = (size, bold, it) =>
      (it ? "italic " : "") +
      (bold ? "bold " : "") +
      size +
      'px "Times New Roman",serif';
    for (let n = 1; n <= 35; n++) {
      let x = 0,
        height = n <= 3 ? 34 : n === 4 || n === 11 ? 58 : n === 33 ? 55 : 34;
      for (let i = 0; i < 8; i++) {
        const id = cols[i] + n,
          merge = mauHDT.merged.find((m) => m.startsWith(id + ":")),
          end = merge ? cols.indexOf(merge.split(":")[1][0]) : i;
        const w = widths.slice(i, end + 1).reduce((a, b) => a + b),
          val = values[id] ?? "";
        const text = typeof val === "number" ? num(val) : String(val);
        const detail = n >= 14 && n <= 23 && i === 2,
          blue = n === 4 || n === 13 || n === 35,
          orange = id === "F10" || id === "F11" || id === "G25";
        const dark = blue || n === 10 || n === 11;
        const fill = i === 7 && n >= 14 && n <= 23 && text.trim() ? "#ffff00" : orange
          ? "#f89b20"
          : dark
            ? blue
              ? "#103653"
              : "#00578a"
            : n % 2 === 0
              ? "#ebf3f8"
              : "white";
        const color = orange
          ? "#103653"
          : dark
            ? n === 11
              ? "#ffff00"
              : "white"
            : "#00578a";
        const left =
          ((i === 1 || i === 2) && n >= 14 && n <= 23) ||
          n <= 3 ||
          n === 4 ||
          (((n >= 5 && n <= 9) || (n >= 26 && n <= 30)) && i <= 2);
        const size = n === 1 ? 25 : n === 11 ? 22 : n === 31 ? 16 : 18,
          lines = [];
        for (const [k, paragraph] of text.split("\n").entries()) {
          const f = font(size, !detail || k === 0, detail && k > 0);
          ctx.font = f;
          let str = "";
          for (const word of paragraph.trim().split(/\s+/)) {
            if (str && ctx.measureText(str + " " + word).width > w - 14) {
              lines.push([str, f]);
              str = "";
            }
            str += (str ? " " : "") + word;
          }
          lines.push([str, f]);
        }
        height = Math.max(height, lines.length * (size + 4) + 12);
        total.push({ n, x, w, lines, fill, color, left, size });
        x += w;
        i = end;
      }
      heights.push(height);
    }
    // Dành thêm chiều cao cho mô tả và chữ ký trên trang A4 ngắn.
    const extra = Math.max(
      0,
      Math.floor((width * 1.405 - heights.reduce((a, b) => a + b)) / 12),
    );
    for (let i = 13; i <= 22; i++) heights[i] += extra;
    heights[32] += extra * 2;
    const height = heights.reduce((a, b) => a + b);
    const scale = Math.min(2, 6400 / height);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);
    for (const c of total) {
      const y = heights.slice(0, c.n - 1).reduce((a, b) => a + b, 0),
        h = heights[c.n - 1];
      ctx.fillStyle = c.fill;
      ctx.fillRect(c.x, y, c.w, h);
      if (c.n >= 5 && c.n <= 30) {
        ctx.strokeStyle = "#668090";
        ctx.strokeRect(c.x, y, c.w, h);
      }
      ctx.fillStyle = c.color;
      ctx.textAlign = c.left ? "left" : "center";
      ctx.textBaseline = "middle";
      c.lines.forEach(([line, f], k) => {
        ctx.font = f;
        ctx.fillText(
          line,
          c.x + (c.left ? 7 : c.w / 2),
          y + h / 2 + (k - (c.lines.length - 1) / 2) * (c.size + 4),
          c.w - 12,
        );
      });
    }
    ctx.fillStyle = "white";
    ctx.fillRect(
      0,
      0,
      234,
      heights.slice(0, 3).reduce((a, b) => a + b),
    );
    ctx.drawImage(document.querySelector("#home img"), 58, 5, 118, 96);
    sheet = { values, widths, heights };
  }
  const fields = {
    client: "C6",
    site: "C7",
    contact: "C8",
    advisor: "C30",
    duration: "C27",
    terms: "C28",
    account: "C29",
    validFor: "C26",
  };
  function update() {
    for (const [key, id] of Object.entries(fields))
      active[id] = $(key).value.trim();
    draw(active);
  }
  function open(source, existing = false) {
    active = source.B20 === "Dây DC" ? { ...source } : insertCableRow(source);
    if (!existing) {
      const now = new Date();
      active.H5 = now.toLocaleDateString("vi-VN");
      active.C5 =
        "HDT-" +
        new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
          .format(now)
          .replaceAll("-", "") +
        "-" +
        crypto.randomUUID().slice(0, 6).toUpperCase();
    }
    for (const [key, id] of Object.entries(fields))
      $(key).value = active[id] || "";
    const canExport = String(active.A4).endsWith("•    DỰ TOÁN") && Number.isFinite(active.G25);
    for (const id of ["pdf", "xlsx", "png"]) $(id).disabled = !canExport;
    $("feedback").textContent = canExport ? "" : "Chỉ xem trước. Cần giá HDT và cấu hình hợp lệ để xuất file.";
    $("editor").showModal();
    $("editor").scrollTop = 0;
    draw(active);
  }
  function download(blob, ext) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = active.C5 + "." + ext;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  function logo() {
    const c = document.createElement("canvas"),
      img = document.querySelector("#home img");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext("2d").drawImage(img, 0, 0);
    return c.toDataURL();
  }
  const prefix = "hdt-quote-";
  function history(rows, account = false) {
    $("locationNote").textContent = account
      ? "Bản lưu riêng theo tài khoản Google."
      : "Bản lưu trên trình duyệt này.";
    $("records").replaceChildren();
    if (!rows.length) $("records").textContent = "Chưa có báo giá đã lưu.";
    for (const row of rows) {
      const btn = document.createElement("button");
      btn.textContent = [
        row.H5,
        row.C6 || row.C5,
        row.C9,
        typeof (row.G25 ?? row.G24) === "number" ? money(row.G25 ?? row.G24) : (row.G25 ?? row.G24),
      ].join(" · ");
      btn.onclick = () => {
        $("archive").close();
        open(row, true);
      };
      $("records").append(btn);
    }
  }
  function loadHistory() {
    $("archive").showModal();
    try {
      history(
        Object.keys(localStorage)
          .filter((k) => k.startsWith(prefix))
          .map((k) => JSON.parse(localStorage.getItem(k)))
          .sort((a, b) => b.savedAt - a.savedAt),
      );
    } catch {
      $("records").textContent =
        "Trình duyệt không cho phép đọc bộ nhớ cục bộ.";
    }
  }
  function init() {
    for (let i = 14; i <= 23; i++) {
      const label = document.createElement("label"),
        box = document.createElement("textarea");
      label.textContent = mauHDT.base["B" + i];
      box.id = "spec" + i;
      box.rows = 3;
      box.maxLength = 600;
      fields[box.id] = "C" + i;
      label.append(box);
      const note = document.createElement("textarea");
      note.id = "note" + i;
      note.rows = 2;
      note.maxLength = 240;
      note.placeholder = "Ghi chú (nếu có)";
      note.setAttribute("aria-label","Ghi chú " + mauHDT.base["B"+i]);
      fields[note.id] = "H" + i;
      $("specs").append(label,note);
    }
    for (const key of Object.keys(fields)) $(key).oninput = update;
    $("editorClose").onclick = () => $("editor").close();
    $("archiveClose").onclick = () => $("archive").close();
    $("issue").onclick = () => open(latest);
    $("archiveOpen").onclick = loadHistory;
    $("saveDevice").onclick = () => {
      try {
        active.savedAt = Date.now();
        localStorage.setItem(prefix + active.C5, JSON.stringify(active));
        $("feedback").textContent = "Đã lưu trên trình duyệt này.";
      } catch {
        $("feedback").textContent =
          "Không lưu được trên trình duyệt. Hãy tải Excel để giữ bản sao.";
      }
    };
    $("saveAccount").hidden = $("readAccount").hidden = !cloud;
    if (cloud) {
      $("saveAccount").onclick = () => {
        $("feedback").textContent = "Đang lưu…";
        google.script.run
          .withSuccessHandler(
            () =>
              ($("feedback").textContent =
                "Đã lưu riêng theo tài khoản Google."),
          )
          .withFailureHandler(
            () =>
              ($("feedback").textContent =
                "Không lưu được. Hãy tải Excel hoặc lưu trên máy."),
          )
          .luuBaoGia(JSON.stringify({ ...active, savedAt: Date.now() }));
      };
      $("readAccount").onclick = () => {
        $("records").textContent = "Đang đọc…";
        google.script.run
          .withSuccessHandler((rows) => history(rows, true))
          .withFailureHandler(
            () => ($("records").textContent = "Không đọc được lịch sử."),
          )
          .lichSu();
      };
    }
    for (const ext of ["pdf", "xlsx", "png"])
      $(ext).onclick = () => {
        try {
          update();
          if (ext === "png") download(TepHDT.png($("paper")), ext);
          else
            download(
              ext === "pdf"
                ? TepHDT.pdf($("paper"))
                : TepHDT.excel(sheet, logo()),
              ext,
            );
        } catch (e) {
          $("feedback").textContent = "Không xuất được file. " + e.message;
        }
      };
  }
  return { init, capture, open };
})();
