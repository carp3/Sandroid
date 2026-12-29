# Runs before every firmware build: packs web/src into one small compressed file.
# Without Node.js the ready-made web/dist/index.html.gz from the repository is used.
import os
import shutil
import subprocess

Import("env")  # noqa: F821  (provided by PlatformIO)

web = os.path.join(env["PROJECT_DIR"], "web")  # noqa: F821
npm = shutil.which("npm")      # the full path: on Windows it is npm.cmd
if npm:
    if not os.path.isdir(os.path.join(web, "node_modules")):
        subprocess.run([npm, "ci", "--no-audit", "--no-fund"], cwd=web, check=True)
    subprocess.run([npm, "run", "--silent", "build"], cwd=web, check=True)
else:
    print("Node.js not found: using the ready-made web page")
