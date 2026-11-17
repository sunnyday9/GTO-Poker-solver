"""Fetch pinned, checksum-verified public format fixtures for optional regression tests."""

from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

COMMIT = "d0305cda39b2edcf8de591189d68eceafd8eefd0"
BASE = f"https://raw.githubusercontent.com/jejellyroll-fr/fpdb-3/{COMMIT}/regression-test-files/tour/GGPoker/Flop/"
FILES = {
    "NLHE-8max-MTT-USD-1050-202104.extra.space.txt": "5ebaea005932d1b789a6b6d72947760f0f9974f1611dd50efad7e6f1950f98d8",
    "NLHE-8max-MTT-USD-250-202006.txt": "1e18a9eb28d1c8933c8d01b744569eea2c11a382c82828c5855cba017e6079b6",
    "NLHE-8max-MTT-USD-52.50-202104.KO.txt": "9d6569d4fecc1f1edda4d207afdb5d94864d3177e2293b1fc64095d86d9c6d07",
    "NLHE-8max-MTT-USD-5k-202008.txt": "6896aa0eadb1c56091277c156923b356a8e07f7c16a22cc479931a3071ff8ff0",
}


def main() -> None:
    target = Path(__file__).resolve().parents[1] / "output" / "reference" / "gg-fixtures"
    target.mkdir(parents=True, exist_ok=True)
    for name, expected in FILES.items():
        path = target / name
        if path.exists() and sha256(path.read_bytes()).hexdigest() == expected:
            print(f"Verified existing fixture: {name}")
            continue
        with urlopen(BASE + name, timeout=30) as response:
            data = response.read(2_000_001)
        if len(data) > 2_000_000 or sha256(data).hexdigest() != expected:
            raise ValueError(f"Unexpected size or checksum for {name}; existing file preserved.")
        path.write_bytes(data)
        print(f"Downloaded and verified: {name}")


if __name__ == "__main__":
    main()
