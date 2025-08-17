importJSON(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (evt) => {
    try {
      const data = JSON.parse(String(evt.target?.result || "[]"));
      if (!Array.isArray(data)) throw new Error("Invalid JSON format.");
      data.forEach((r, idx) => {
        if (!r || !r.date || !r.course) {
          throw new Error(`Invalid JSON row at index ${idx + 1}: missing date or course`);
        }
      });
      const sanitized = data
        .map((r) => ({
          ...r,
          id: r.id || uid(),
          holes: Number(r.holes) || (r.holesData?.length || 18),
          holesData: (r.holesData || defaultHoles(18)).map((h, i) => ({
            hole: i + 1,
            par: Number(h.par) || 4,
            strokes: Number(h.strokes) || 4,
            putts: Number(h.putts) || 2,
            fir: Boolean(h.fir),
            gir: Boolean(h.gir),
            penalties: Number(h.penalties) || 0,
          })),
        }))
        .map((r) => ({ ...r, totals: computeTotals(r.holesData.slice(0, r.holes)) }));
      setRounds((prev) => dedupeById([...prev, ...sanitized]));
      const jsonInput = document.getElementById("jsonImportInput");
      if (jsonInput && jsonInput instanceof HTMLInputElement) {
        jsonInput.value = "";
      }
      alert(`Imported ${sanitized.length} rounds from JSON.`);
    } catch (err) {
      alert("Failed to import JSON: " + err.message);
    }
  };
  reader.readAsText(file);
}

function importCSV(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (evt) => {
    try {
      const text = String(evt.target?.result || "");
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) throw new Error("CSV has no data rows");
      const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
      const req = ["date","course","holes","score","to_par","putts","fir_pct","gir_pct","penalties"];
      const missing = req.filter((c) => !headers.includes(c));
      if (missing.length) throw new Error("Missing columns: " + missing.join(", "));
      const rows = lines.slice(1).map((line) => smartCsvSplit(line));
      const parsed = rows.map((cols, idx) => {
        const obj = Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? ""]))
        if (!obj.date || !obj.course || isNaN(Number(obj.score))) {
          throw new Error(`Invalid CSV row ${idx + 2}: missing required fields or invalid score`);
        }
        const holes = Number(obj.holes) || 18;
        const parTotal = Number(obj.score) - Number(obj.to_par || 0);
        return {
          id: uid(),
          date: obj.date,
          course: obj.course.replaceAll('"', "").trim(),
          holes,
          holesData: defaultHoles(holes).map((h) => ({ ...h })),
          totals: {
            parTotal: Number.isFinite(parTotal) ? parTotal : (holes * 72) / 18,
            scoreTotal: Number(obj.score) || holes * 4,
            toPar: Number(obj.to_par) || 0,
            putts: Number(obj.putts) || 0,
            firEligible: Math.round((holes * 2) / 3),
            firCount: Math.round(((Number(obj.fir_pct) || 0) / 100) * Math.round((holes * 2) / 3)),
            firPct: Number(obj.fir_pct) || 0,
            girCount: Math.round(((Number(obj.gir_pct) || 0) / 100) * holes),
            girPct: Number(obj.gir_pct) || 0,
            penalties: Number(obj.penalties) || 0,
          },
        };
      });
      setRounds((prev) => dedupeById([...prev, ...parsed]));
      const csvInput = document.getElementById("csvImportInput");
      if (csvInput && csvInput instanceof HTMLInputElement) {
        csvInput.value = "";
      }
      alert(`Imported ${parsed.length} rounds from CSV.`);
    } catch (err) {
      alert("Failed to import CSV: " + err.message);
    }
  };
  reader.readAsText(file);
}
