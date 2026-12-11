
"""Machine-readable reports for saved experiment data."""
import csv
import io
import json



def json_report(experiment):
    return json.dumps(experiment,indent=2)


def csv_report(experiment):
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["algorithm","score","bitstring","runtime_ms"])
    result = experiment["result"]
    for row in [*result["classical"],{"algorithm":"QAOA",**result["ideal"]}]:
        writer.writerow([row["algorithm"],row["score"],row["bitstring"],row["ms"]])
    return out.getvalue()
