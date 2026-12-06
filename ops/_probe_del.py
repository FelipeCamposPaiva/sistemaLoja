import pathlib
import pymysql

props = {}
for line in pathlib.Path(r"C:\Projetos\ERP-TemDeTudo\backend\config\local.properties").read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.strip().startswith("#"):
        k, v = line.split("=", 1)
        props[k.strip()] = v.strip()

conn = pymysql.connect(
    host="127.0.0.1",
    user=props["DB_USERNAME"],
    password=props["DB_PASSWORD"],
    database="temdetudo_db",
    charset="utf8mb4",
)
cur = conn.cursor()
cur.execute("SELECT MAX(id), COUNT(*) FROM clientes")
print("resumo", cur.fetchone())
cur.execute(
    """
    SELECT id FROM clientes
    WHERE REPLACE(REPLACE(REPLACE(IFNULL(cpf_cnpj, ''), '.', ''), '-', ''), ' ', '') = '52998224725'
       OR nome = 'Contato Probe Unico'
    """
)
rows = cur.fetchall()
print("rows", len(rows))
ids = [row[0] for row in rows]
if ids:
    cur.execute("DELETE FROM auditoria WHERE entidade = 'CLIENTE' AND registro_id = %s", (ids[0],))
    print("auditoria", cur.rowcount)
    cur.execute("DELETE FROM clientes WHERE id = %s", (ids[0],))
    print("clientes", cur.rowcount)
    conn.commit()
conn.close()
