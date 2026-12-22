"""Run the local Django API with python main.py."""

import os
from pathlib import Path
import socket
import subprocess
import sys


def main():
    backend = Path(__file__).resolve().parent
    python = (
        backend.parent
        / ".venv"
        / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    )
    args = sys.argv[1:]
    if not args or args[0].startswith("-"):
        args.insert(0, "127.0.0.1:8000")
    if args[0] == "127.0.0.1:8000":
        with socket.socket() as probe:
            probe.settimeout(1)
            if probe.connect_ex(("127.0.0.1", 8000)) == 0:
                print(
                    "Port 8000 is already in use. Check http://127.0.0.1:8000/api/catalog/"
                )
                return 1
    command = [
        str(python) if python.exists() else sys.executable,
        "manage.py",
        "runserver",
        *args,
    ]
    try:
        return subprocess.call(command, cwd=backend)
    except KeyboardInterrupt:
        return 0


if __name__ == "__main__":
    sys.exit(main())
