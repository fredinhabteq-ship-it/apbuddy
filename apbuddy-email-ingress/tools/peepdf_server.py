from flask import Flask, request, jsonify
from peepdf.PDFCore import PDFParser

app = Flask(__name__)

def scan_pdf_bytes(data):
    parser = PDFParser(data=data)
    try:
        parser.parse()
    except Exception as e:
        return False, f"parse error: {e}"
    doc = parser.doc

    alerts = []
    for obj in doc.getObjects():
        if obj.getValue().get("/JS") or obj.getValue().get("/JavaScript"):
            alerts.append("embedded JS")
    return (len(alerts) == 0, alerts or ["clean"])

@app.route("/scan", methods=["POST"])
def scan():
    ok, alerts = scan_pdf_bytes(request.data)
    return jsonify({"ok": ok, "alerts": alerts}), (200 if ok else 422)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8081)
