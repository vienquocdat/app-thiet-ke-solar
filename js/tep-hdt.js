// Tạo file ngay trên máy. Không gửi báo giá sang dịch vụ chuyển đổi.
const TepHDT = (() => {
  const enc = new TextEncoder(),
    bytes = (s) => enc.encode(s),
    image = (url) =>
      Uint8Array.from(atob(url.split(",")[1]), (c) => c.charCodeAt(0));
  function zip(files) {
    const parts = [],
      dir = [];
    let offset = 0;
    for (const [name, data] of Object.entries(files)) {
      const raw = typeof data === "string" ? bytes(data) : data;
      let crc = -1;
      for (const b of raw) {
        crc ^= b;
        for (let i = 0; i < 8; i++)
          crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
      const header = new DataView(new ArrayBuffer(30 + name.length));
      header.setUint32(0, 0x04034b50, true);
      header.setUint16(4, 20, true);
      header.setUint16(12, 33, true);
      header.setUint32(14, ~crc, true);
      for (const i of [18, 22]) header.setUint32(i, raw.length, true);
      header.setUint16(26, name.length, true);
      const h = new Uint8Array(header.buffer);
      h.set(bytes(name), 30);
      const c = new DataView(new ArrayBuffer(46 + name.length)),
        buf = new Uint8Array(c.buffer);
      c.setUint32(0, 0x02014b50, true);
      c.setUint16(4, 20, true);
      buf.set(h.slice(4, 30), 6);
      c.setUint32(42, offset, true);
      buf.set(bytes(name), 46);
      dir.push(buf);
      parts.push(h, raw);
      offset += h.length + raw.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    for (const i of [8, 10]) end.setUint16(i, dir.length, true);
    end.setUint32(
      12,
      dir.reduce((a, d) => a + d.length, 0),
      true,
    );
    end.setUint32(16, offset, true);
    return new Blob([...parts, ...dir, end], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }
  const xml = (s) =>
    escapeText(String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ""));
  function excel(sheet, logo) {
    const ns = "http://schemas.openxmlformats.org/",
      rel = ns + "officeDocument/2006/relationships",
      ss = ns + "spreadsheetml/2006/main";
    const links = (entries) =>
      '<Relationships xmlns="' +
      ns +
      'package/2006/relationships">' +
      entries
        .map(
          ([type, path], i) =>
            '<Relationship Id="rId' +
            (i + 1) +
            '" Type="' +
            rel +
            "/" +
            type +
            '" Target="' +
            path +
            '"/>',
        )
        .join("") +
      "</Relationships>";
    const types = {
      "workbook.xml": "spreadsheetml.sheet.main",
      "worksheets/sheet1.xml": "spreadsheetml.worksheet",
      "styles.xml": "spreadsheetml.styles",
      "theme/theme1.xml": "theme",
      "drawings/drawing1.xml": "drawing",
    };
    const files = {
      "[Content_Types].xml":
        '<Types xmlns="' +
        ns +
        'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/>' +
        Object.entries(types)
          .map(
            ([p, t]) =>
              '<Override PartName="/xl/' +
              p +
              '" ContentType="application/vnd.openxmlformats-officedocument.' +
              t +
              '+xml"/>',
          )
          .join("") +
        "</Types>",
      "_rels/.rels": links([["officeDocument", "xl/workbook.xml"]]),
      "xl/workbook.xml":
        '<workbook xmlns="' +
        ss +
        '" xmlns:r="' +
        rel +
        '"><sheets><sheet name="HDT" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">HDT!$A$1:$H$35</definedName></definedNames><calcPr fullCalcOnLoad="1"/></workbook>',
      "xl/_rels/workbook.xml.rels": links([
        ["worksheet", "worksheets/sheet1.xml"],
        ["styles", "styles.xml"],
        ["theme", "theme/theme1.xml"],
      ]),
      "xl/styles.xml": mauHDT.styles.replace('<dxfs count="0"/>',
        '<dxfs count="3">' + ["FFFFFF00","FFEBF3F8","FFFFFFFF"].map(rgb =>
          '<dxf><fill><patternFill><bgColor rgb="' + rgb + '"/></patternFill></fill></dxf>').join("") + '</dxfs>'),
      "xl/theme/theme1.xml": mauHDT.theme,
      "xl/drawings/drawing1.xml": mauHDT.drawing,
      "xl/drawings/_rels/drawing1.xml.rels": links([
        ["image", "../media/image1.png"],
      ]),
      "xl/media/image1.png": image(logo),
      "xl/worksheets/_rels/sheet1.xml.rels": links([
        ["drawing", "../drawings/drawing1.xml"],
      ]),
    };
    const { values, heights, widths } = sheet;
    const rows = heights
      .map((height, i) => {
        const n = i + 1;
        return (
          '<row r="' +
          n +
          '" ht="' +
          Math.max(n === 1 ? 35 : 23, Math.ceil(height * 0.75)) +
          '" customHeight="1">' +
          widths
            .map((_, j) => {
              const id = "ABCDEFGH"[j] + n,
                v = values[id] ?? "",
                note = j === 7 && n >= 14 && n <= 23 && String(v).trim(),
                cell = '<c r="' + id + '" s="' + (note ? 27 : mauHDT.cells[id] || 0) + '"';
              if (j === 6 && n >= 14 && n <= 23 && v === "")
                return cell + ' t="str"><f>IF(COUNT(E'+n+':F'+n+')=2,ROUND(E'+n+'*F'+n+',0),"")</f><v></v></c>';
              let formula = "";
              if (typeof v === "number") {
                if (j === 6 && n >= 14 && n <= 23)
                  formula = "ROUND(E" + n + "*F" + n + ",0)";
                if (id === "C24") formula = "SUM(G14:G23)";
                if (id === "G25") formula = "C24-G24";
                if (id === "F11") formula = "G25";
                return (
                  cell +
                  ">" +
                  (formula ? "<f>" + formula + "</f>" : "") +
                  "<v>" +
                  v +
                  "</v></c>"
                );
              }
              const text = String(v).split("\n");
              const rich = j === 2 && n >= 14 && n <= 23;
              return (
                cell +
                ' t="inlineStr"><is>' +
                (rich
                  ? text
                      .map(
                        (line, k) =>
                          '<r><rPr><rFont val="Times New Roman"/><b val="' +
                          (k ? 0 : 1) +
                          '"/><i val="' +
                          (k ? 1 : 0) +
                          '"/><color rgb="FF00578A"/><sz val="14"/></rPr><t xml:space="preserve">' +
                          xml((k ? "\n" : "") + line) +
                          "</t></r>",
                      )
                      .join("")
                  : '<t xml:space="preserve">' + xml(v) + "</t>") +
                "</is></c>"
              );
            })
            .join("") +
          "</row>"
        );
      })
      .join("");
    files["xl/worksheets/sheet1.xml"] =
      '<worksheet xmlns="' +
      ss +
      '" xmlns:r="' +
      rel +
      '"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><cols>' +
      widths
        .map(
          (w, i) =>
            '<col min="' +
            (i + 1) +
            '" max="' +
            (i + 1) +
            '" width="' +
            w / 8 +
            '" customWidth="1"/>',
        )
        .join("") +
      "</cols><sheetData>" +
      rows +
      '</sheetData><mergeCells count="' +
      mauHDT.merged.length +
      '">' +
      mauHDT.merged.map((m) => '<mergeCell ref="' + m + '"/>').join("") +
      '</mergeCells><conditionalFormatting sqref="H14:H23">' +
      ['LEN(TRIM(CLEAN(H14)))&gt;0','ISEVEN(ROW())','ISODD(ROW())'].map((test,i) =>
        '<cfRule type="expression" dxfId="' + i + '" priority="' + (i+1) + '" stopIfTrue="1"><formula>' + test + '</formula></cfRule>').join("") +
      '</conditionalFormatting><printOptions horizontalCentered="1"/><pageMargins left="0.2" right="0.2" top="0.2" bottom="0.2" header="0" footer="0"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="1"/><drawing r:id="rId1"/></worksheet>';
    return zip(files);
  }
  // PDF một trang A4 nhúng ảnh JPEG của đúng bản xem trước.
  function pdf(canvas) {
    const jpg = image(canvas.toDataURL("image/jpeg", 0.96)),
      parts = [],
      pos = [];
    let size = 0;
    function put(s) {
      const d = typeof s === "string" ? bytes(s) : s;
      parts.push(d);
      size += d.length;
    }
    function obj(i, s) {
      pos[i] = size;
      put(i + " 0 obj\n" + s + "\nendobj\n");
    }
    put("%PDF-1.4\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, "<< /Type /Pages /Count 1 /Kids [3 0 R] >>");
    obj(
      3,
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im 5 0 R >> >> /Contents 4 0 R >>",
    );
    const scale = Math.min(567 / canvas.width, 814 / canvas.height),
      w = canvas.width * scale,
      h = canvas.height * scale;
    const draw =
      "q " +
      w +
      " 0 0 " +
      h +
      " " +
      (595 - w) / 2 +
      " " +
      (828 - h) +
      " cm /Im Do Q";
    obj(
      4,
      "<< /Length " + draw.length + " >>\nstream\n" + draw + "\nendstream",
    );
    pos[5] = size;
    put(
      "5 0 obj\n<< /Type /XObject /Subtype /Image /Width " +
        canvas.width +
        " /Height " +
        canvas.height +
        " /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /DCTDecode /Length " +
        jpg.length +
        " >>\nstream\n",
    );
    put(jpg);
    put("\nendstream\nendobj\n");
    const xref = size;
    put(
      "xref\n0 6\n0000000000 65535 f \n" +
        pos
          .slice(1)
          .map((n) => String(n).padStart(10, "0") + " 00000 n \n")
          .join("") +
        "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
        xref +
        "\n%%EOF",
    );
    return new Blob(parts, { type: "application/pdf" });
  }
  return {
    pdf,
    excel,
    png: (canvas) =>
      new Blob([image(canvas.toDataURL())], { type: "image/png" }),
  };
})();
