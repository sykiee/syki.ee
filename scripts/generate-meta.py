"""Write the site's update dates from Git history rather than the GitHub API."""

from pathlib import Path
import json
import subprocess

root = Path(__file__).resolve().parent.parent


def last_commit_date(path=None):
    command = ["git", "log", "-1", "--format=%cI"]
    if path is not None:
        command += ["--", path]

    result = subprocess.run(command, cwd=root, capture_output=True, text=True, check=True)
    return result.stdout.strip() or None


metadata = {
    "site": last_commit_date(),
    "status": last_commit_date("json/status.json"),
    "currently": last_commit_date("json/currently.json")
}

output = root / "json" / "meta.json"
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(metadata, indent=4) + "\n", encoding="utf-8")
print(f"generated: {output.relative_to(root)}")
