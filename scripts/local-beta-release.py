#!/usr/bin/env python3
"""Create and verify a deterministic, source-only local beta bundle."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import zipfile


ROOT = Path(__file__).resolve().parents[1]
SCHEMA = "riverlab.local-beta-source-manifest.v1"
RECEIPT_SCHEMA = "riverlab.local-beta-package-receipt.v1"
MAX_FILE_BYTES = 8 * 1024 * 1024
MAX_BUNDLE_BYTES = 80 * 1024 * 1024
MAX_FILES = 5000

ROOT_FILES = (
    ".gitattributes",
    ".gitignore",
    "README.md",
    "LICENSE",
    "CHANGELOG.md",
    "CONTEXT.md",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "vite.config.ts",
    "vitest.config.ts",
    "index.html",
)
TREE_ROOTS = ("src", "tests", "public", "scripts")
SCRIPT_SUFFIXES = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".py", ".md"}
DOC_SUFFIXES = {".md", ".json"}
EXCLUDED_PARTS = {
    ".git",
    ".hg",
    ".svn",
    ".local",
    ".scratch",
    ".cache",
    ".pytest_cache",
    ".playwright-cli",
    ".vite",
    ".turbo",
    "node_modules",
    "output",
    "dist",
    "graphify-out",
    "coverage",
    "__pycache__",
    "cache",
    "caches",
    "backup",
    "backups",
    "private",
    "private-data",
    "credentials",
    "secrets",
}
EXCLUDED_SUFFIXES = {
    ".7z",
    ".bak",
    ".backup",
    ".bz2",
    ".db",
    ".gz",
    ".log",
    ".pyc",
    ".pyo",
    ".rar",
    ".sqlite",
    ".sqlite3",
    ".tar",
    ".tgz",
    ".tmp",
    ".xz",
    ".zst",
    ".zip",
}
EXACT_DOCS = (
    "docs/solver.md",
    "docs/architecture/mtt-study-tool.md",
    "docs/research/texas-repair/outcome.md",
    "docs/research/multistreet-method.md",
    "docs/validation/page-review-fixes-2026-11-17.md",
    "docs/validation/fresh-user-human-pilot.md",
    "docs/validation/practice-candidate-scope-contestable-betting-2026-11-15-v9-v1.json",
)
CANDIDATE_BINDING = "docs/release/pilot-2026-11-17/candidate-binding.json"
RUNTIME_ROOT_FILES = {
    "index.html",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "vite.config.ts",
}


class PackageError(Exception):
    """A source selection, package, or verification error."""


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def canonical_json(value: object) -> bytes:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")


def posix(path: Path) -> str:
    return path.as_posix()


def allowed_path(relative: str) -> bool:
    path = Path(relative)
    if relative in {".gitattributes", ".gitignore"}:
        return True
    parts = path.parts
    if any(part.lower() in EXCLUDED_PARTS or part.startswith(".") for part in parts):
        return False
    suffix = path.suffix.lower()
    if suffix in EXCLUDED_SUFFIXES or path.name.lower().startswith(".env"):
        return False
    if path.name.lower().endswith(".tar.gz"):
        return False
    return True


def gather_files() -> list[Path]:
    selected: set[Path] = set()

    def add(path: Path, *, required: bool = False) -> None:
        if not path.exists():
            if required:
                raise PackageError(f"Required allowlisted file is missing: {posix(path.relative_to(ROOT))}")
            return
        if path.is_symlink() or not path.is_file():
            raise PackageError(f"Allowlisted item is not a regular file: {posix(path.relative_to(ROOT))}")
        relative = posix(path.relative_to(ROOT))
        if not allowed_path(relative):
            return
        selected.add(path)

    for name in ROOT_FILES:
        add(ROOT / name, required=True)

    for directory in TREE_ROOTS:
        base = ROOT / directory
        if not base.is_dir():
            raise PackageError(f"Required allowlisted directory is missing: {directory}/")
        for path in sorted(base.rglob("*")):
            if path.is_symlink():
                raise PackageError(f"Symlink found in allowlisted tree: {posix(path.relative_to(ROOT))}")
            if path.is_file():
                relative = posix(path.relative_to(ROOT))
                if directory != "scripts" or path.suffix.lower() in SCRIPT_SUFFIXES:
                    add(path)

    solver_examples = ROOT / "examples" / "solver"
    if not solver_examples.is_dir():
        raise PackageError("Required allowlisted directory is missing: examples/solver/")
    for path in sorted(solver_examples.rglob("*.json")):
        add(path)

    for path in sorted((ROOT / "docs" / "adr").glob("*.md")):
        add(path)
    for name in EXACT_DOCS:
        add(ROOT / name, required=True)

    validation = ROOT / "docs" / "validation"
    for path in sorted(validation.glob("local-beta-*.md")):
        add(path)

    release_docs = ROOT / "docs" / "release"
    if release_docs.exists():
        for path in sorted(release_docs.rglob("*")):
            if path.is_symlink():
                raise PackageError(f"Symlink found in release documentation: {posix(path.relative_to(ROOT))}")
            if path.is_file() and path.suffix.lower() in DOC_SUFFIXES:
                add(path)

    if len(selected) > MAX_FILES:
        raise PackageError(f"Allowlist selected {len(selected)} files; limit is {MAX_FILES}.")
    return sorted(selected, key=lambda path: posix(path.relative_to(ROOT)).casefold())


def load_versions() -> tuple[str, dict[str, object], dict[str, object]]:
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    lock = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))
    version = package.get("version")
    if not isinstance(version, str) or not version:
        raise PackageError("package.json must declare a non-empty version.")
    if lock.get("version") != version or lock.get("packages", {}).get("", {}).get("version") != version:
        raise PackageError("package.json and both package-lock version fields must match.")
    if package.get("private") is not True:
        raise PackageError("Local beta package must remain private; public npm publishing is out of scope.")
    engines = package.get("engines", {})
    if engines.get("node") != ">=24 <25":
        raise PackageError("package.json must constrain the tested runtime to Node.js 24.x (>=24 <25).")
    return version, package, lock


def file_records(files: list[Path]) -> tuple[list[dict[str, object]], dict[str, bytes]]:
    records: list[dict[str, object]] = []
    contents: dict[str, bytes] = {}
    total = 0
    for path in files:
        relative = posix(path.relative_to(ROOT))
        # Source-bound evidence hashes raw bytes, so the bundle preserves them exactly.
        data = path.read_bytes()
        if len(data) > MAX_FILE_BYTES:
            raise PackageError(f"Allowlisted file exceeds {MAX_FILE_BYTES} bytes: {relative}")
        total += len(data)
        if total > MAX_BUNDLE_BYTES:
            raise PackageError(f"Allowlisted source exceeds {MAX_BUNDLE_BYTES} bytes in total.")
        contents[relative] = data
        records.append({"path": relative, "size": len(data), "sha256": sha256(data)})
    return records, contents


def digest_records(version: str, records: list[dict[str, object]], paths: set[str] | None = None) -> str:
    chosen = [record for record in records if paths is None or record["path"] in paths]
    payload = {"schema": SCHEMA, "version": version, "files": chosen}
    return sha256(canonical_json(payload))


def verify_directory(directory: Path) -> dict[str, object]:
    manifest_path = directory / "manifest.json"
    receipt_path = directory / "receipt.json"
    if not manifest_path.is_file() or not receipt_path.is_file():
        raise PackageError("Package output must contain manifest.json and receipt.json.")
    manifest_bytes = manifest_path.read_bytes()
    manifest = json.loads(manifest_bytes)
    receipt = json.loads(receipt_path.read_text(encoding="utf-8"))
    if manifest.get("schema") != SCHEMA or receipt.get("schema") != RECEIPT_SCHEMA:
        raise PackageError("Unsupported manifest or receipt schema.")
    archive_name = manifest.get("archive", {}).get("file")
    if not isinstance(archive_name, str) or Path(archive_name).name != archive_name:
        raise PackageError("Manifest contains an invalid archive filename.")
    archive_path = directory / archive_name
    if not archive_path.is_file():
        raise PackageError(f"Archive is missing: {archive_name}")
    archive_sha = sha256(archive_path.read_bytes())
    if archive_sha != manifest["archive"].get("sha256"):
        raise PackageError("Source archive SHA-256 does not match manifest.")
    if receipt.get("archiveSha256") != archive_sha:
        raise PackageError("Source archive SHA-256 does not match receipt.")
    if receipt.get("manifestSha256") != sha256(manifest_bytes):
        raise PackageError("Manifest SHA-256 does not match receipt.")

    expected = {record["path"]: record for record in manifest.get("files", [])}
    with zipfile.ZipFile(archive_path, "r") as archive:
        members = archive.namelist()
        if len(members) != len(set(members)):
            raise PackageError("Archive contains duplicate paths.")
        if set(members) != set(expected):
            raise PackageError("Archive member list does not match the allowlisted manifest.")
        for name in members:
            data = archive.read(name)
            record = expected[name]
            if len(data) != record.get("size") or sha256(data) != record.get("sha256"):
                raise PackageError(f"Archive file hash or size mismatch: {name}")

    return {
        "version": manifest["version"],
        "files": len(expected),
        "archive": archive_name,
        "archiveSha256": archive_sha,
        "sourceDigestSha256": manifest["sourceDigestSha256"],
        "runtimeDigestSha256": manifest["runtimeDigestSha256"],
    }


def package(out_value: str) -> None:
    version, _package, _lock = load_versions()
    files = gather_files()
    records, contents = file_records(files)
    out_path = Path(out_value)
    if not out_path.is_absolute():
        out_path = (ROOT / out_path).resolve()
    else:
        out_path = out_path.resolve()
    output_root = (ROOT / "output").resolve()
    try:
        out_path.relative_to(output_root)
    except ValueError as error:
        raise PackageError("Package artifacts must be written below the ignored output/ directory.") from error
    if out_path.exists():
        raise PackageError(f"Refusing to overwrite existing package output: {out_path}")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    binding_path = CANDIDATE_BINDING
    identity_records = [record for record in records if record["path"] != binding_path]
    runtime_names = {
        record["path"]
        for record in records
        if record["path"].startswith(("src/", "public/")) or record["path"] in RUNTIME_ROOT_FILES
    }
    tests_names = {
        record["path"]
        for record in records
        if record["path"].startswith(("tests/", "scripts/")) or record["path"] == "vitest.config.ts"
    }
    docs_names = {
        record["path"]
        for record in records
        if record["path"].startswith("docs/") or record["path"] in {"README.md", "LICENSE", "CHANGELOG.md", "CONTEXT.md", ".gitattributes", ".gitignore"}
    }
    if binding_path in docs_names:
        docs_names.remove(binding_path)

    archive_name = f"riverlab-{version}-source.zip"
    manifest: dict[str, object] = {
        "schema": SCHEMA,
        "version": version,
        "archive": {"file": archive_name, "compression": "stored", "sha256": ""},
        "hashDefinitions": {
            "sourceDigestSha256": "SHA-256 of canonical schema/version/file records, excluding candidate-binding.json.",
            "runtimeDigestSha256": "SHA-256 of the runtime source/config/lock inventory; documentation and tests are excluded.",
            "testDigestSha256": "SHA-256 of tests/, scripts/, and Vitest configuration.",
            "documentationDigestSha256": "SHA-256 of bundled documentation, excluding candidate-binding.json.",
            "fileSha256": "SHA-256 of each file's exact workspace bytes in the ZIP; no line-ending conversion is performed.",
        },
        "runtimeDigestSha256": digest_records(version, records, runtime_names),
        "testDigestSha256": digest_records(version, records, tests_names),
        "documentationDigestSha256": digest_records(version, records, docs_names),
        "sourceDigestSha256": digest_records(version, identity_records),
        "bindingMetadata": {
            "path": binding_path if binding_path in contents else None,
            "sha256": sha256(contents[binding_path]) if binding_path in contents else None,
            "excludedFromDigests": True,
        },
        "files": records,
        "excludedRoots": ["node_modules/", "output/", ".local/", ".scratch/", "dist/", "graphify-out/", ".playwright-cli/"],
    }

    with tempfile.TemporaryDirectory(prefix=f".{out_path.name}.tmp-", dir=out_path.parent) as temporary:
        staging = Path(temporary)
        archive_path = staging / archive_name
        with zipfile.ZipFile(archive_path, "w", compression=zipfile.ZIP_STORED, allowZip64=True) as archive:
            for relative in sorted(contents, key=str.casefold):
                info = zipfile.ZipInfo(relative, date_time=(1980, 1, 1, 0, 0, 0))
                info.create_system = 3
                info.compress_type = zipfile.ZIP_STORED
                info.external_attr = 0o100644 << 16
                info.flag_bits = 0x800
                archive.writestr(info, contents[relative])

        manifest["archive"]["sha256"] = sha256(archive_path.read_bytes())
        manifest_bytes = (json.dumps(manifest, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
        (staging / "manifest.json").write_bytes(manifest_bytes)
        receipt = {
            "schema": RECEIPT_SCHEMA,
            "version": version,
            "archive": archive_name,
            "archiveSha256": manifest["archive"]["sha256"],
            "manifestSha256": sha256(manifest_bytes),
        }
        (staging / "receipt.json").write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
        verify_directory(staging)
        os.replace(staging, out_path)

    summary = verify_directory(out_path)
    print(json.dumps({"created": str(out_path), **summary}, ensure_ascii=False, indent=2))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    package_parser = commands.add_parser("package", help="create a new allowlisted source bundle")
    package_parser.add_argument("--out", required=True, help="new output directory below output/")
    verify_parser = commands.add_parser("verify", help="verify a previously created package directory")
    verify_parser.add_argument("--package", required=True, help="package output directory")
    arguments = parser.parse_args()

    try:
        if arguments.command == "package":
            package(arguments.out)
        else:
            directory = Path(arguments.package)
            if not directory.is_absolute():
                directory = (ROOT / directory).resolve()
            print(json.dumps(verify_directory(directory), ensure_ascii=False, indent=2))
        return 0
    except (PackageError, OSError, json.JSONDecodeError, zipfile.BadZipFile, KeyError, TypeError) as error:
        print(f"local beta release packaging failed: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
