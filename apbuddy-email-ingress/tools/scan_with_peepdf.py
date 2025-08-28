import sys
from peepdf.PDFCore import PDFParser

def scan_pdf(path):
    parser = PDFParser(path)
    try:
        parser.parse()
    except Exception as e:
        return False, f"parse error: {e}"
    doc = parser.doc

    alerts = []
    for obj in doc.trailer["/Root"].getObjects():
        if obj.getValue().get("/JS") or obj.getValue().get("/JavaScript"):
            alerts.append("Found embedded JavaScript")
    for obj in doc.getObjects():
        if obj.getValue().name == "/ObjStm":
            alerts.append(f"Object stream in obj {obj.getId()}")
    if alerts:
        return False, "; ".join(alerts)
    return True, "clean"

if __name__ == "__main__":
    path = sys.argv[1]
    ok, msg = scan_pdf(path)
    print("RESULT:", ok, msg)
    sys.exit(0 if ok else 1)
