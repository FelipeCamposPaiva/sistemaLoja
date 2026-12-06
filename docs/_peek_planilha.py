# -*- coding: utf-8 -*-
import json
from datetime import date, datetime
from pathlib import Path

import openpyxl

p = Path(__file__).with_name("Planilha Anual.xlsx")
wb = openpyxl.load_workbook(p, data_only=True)


def ser(v):
    if v is None:
        return None
    if isinstance(v, (datetime, date)):
        return v.isoformat()
    if isinstance(v, float):
        return round(v, 6)
    if isinstance(v, (int, str, bool)):
        return v
    return str(v)


out = {}
for name in wb.sheetnames:
    ws = wb[name]
    rows = []
    for row in ws.iter_rows(values_only=True):
        vals = [ser(c) for c in row]
        if any(v is not None and str(v).strip() != "" for v in vals):
            rows.append(vals)
    out[name] = {"max_col": ws.max_column, "nrows": len(rows), "rows": rows}

Path(__file__).with_name("_planilha_peek.json").write_text(
    json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
)
print("OK", list(out.keys()))
for k, v in out.items():
    print(f"{k}: nrows={v['nrows']}")
