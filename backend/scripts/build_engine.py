import os
import sys
import shutil
import subprocess


def build_engine() -> None:
    backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    fonts_dir = os.path.join(backend_dir, "fonts")
    os.makedirs(fonts_dir, exist_ok=True)

    dist_dir = os.path.join(backend_dir, "dist")
    build_dir = os.path.join(backend_dir, "build")
    spec_file = os.path.join(backend_dir, "edit-pdf-engine.spec")

    for folder in (dist_dir, build_dir):
        if os.path.exists(folder):
            shutil.rmtree(folder, ignore_errors=True)
    if os.path.exists(spec_file):
        os.remove(spec_file)

    add_data_sep = ";" if os.name == "nt" else ":"

    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onedir",
        "--noconsole",
        "--name",
        "edit-pdf-engine",
        "--add-data",
        f"{fonts_dir}{add_data_sep}fonts",
        "--collect-all",
        "rapidocr",
        "--collect-all",
        "onnxruntime",
        "--collect-all",
        "pdf2docx",
        "--collect-submodules",
        "uvicorn",
        "--collect-submodules",
        "fastapi",
        "--hidden-import",
        "multipart",
        "--hidden-import",
        "python_multipart",
        "--exclude-module",
        "torch",
        "--exclude-module",
        "transformers",
        "--exclude-module",
        "tensorflow",
        "--exclude-module",
        "matplotlib",
        "--exclude-module",
        "tkinter",
        os.path.join(backend_dir, "main.py"),
    ]

    print("Compilando motor Python independiente (edit-pdf-engine)...")
    subprocess.check_call(cmd, cwd=backend_dir)

    if os.path.exists(spec_file):
        os.remove(spec_file)

    exe_name = "edit-pdf-engine.exe" if os.name == "nt" else "edit-pdf-engine"
    out_exe = os.path.join(dist_dir, "edit-pdf-engine", exe_name)
    if not os.path.exists(out_exe):
        raise RuntimeError(f"No se generó el ejecutable esperado en: {out_exe}")

    print(f"Motor compilado exitosamente en: {out_exe}")


if __name__ == "__main__":
    build_engine()
