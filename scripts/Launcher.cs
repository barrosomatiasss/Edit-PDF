using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("Edit-PDF")]
[assembly: AssemblyDescription("Editor y Suite Documental de PDF para Windows")]
[assembly: AssemblyProduct("Edit-PDF")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace EditPdfLauncher
{
    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            try
            {
                string rootDir = AppDomain.CurrentDomain.BaseDirectory;
                string[] candidates = new string[]
                {
                    Path.Combine(rootDir, "frontend", "release", "win-unpacked", "Edit-PDF.exe"),
                    Path.Combine(rootDir, "frontend", "release", "win-unpacked", "Edit-PDF Studio.exe")
                };

                string electronExe = null;
                foreach (string c in candidates)
                {
                    if (File.Exists(c))
                    {
                        electronExe = c;
                        break;
                    }
                }

                if (electronExe == null)
                {
                    MessageBox.Show(
                        "No se encontró el binario empaquetado de la aplicación.\n\nEjecuta 'npm run dist' en la raíz del proyecto para generarlo.",
                        "Edit-PDF",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }

                string quotedArgs = "";
                if (args != null && args.Length > 0)
                {
                    string[] escaped = new string[args.Length];
                    for (int i = 0; i < args.Length; i++)
                    {
                        string arg = args[i] ?? "";
                        escaped[i] = "\"" + arg.Replace("\"", "\\\"") + "\"";
                    }
                    quotedArgs = string.Join(" ", escaped);
                }

                ProcessStartInfo appPsi = new ProcessStartInfo
                {
                    FileName = electronExe,
                    Arguments = quotedArgs,
                    WorkingDirectory = rootDir,
                    UseShellExecute = false
                };
                Process.Start(appPsi);
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "Error al iniciar Edit-PDF:\n" + ex.Message,
                    "Edit-PDF",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }
    }
}
