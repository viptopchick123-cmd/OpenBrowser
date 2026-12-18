using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace OpenBrowserSetup
{
    internal static class Program
    {
        private const string ProductName = "Open Browser";
        private const string DefaultRepo = OpenBrowser.BuildInfo.Repo;
        private const string InstallVersion = OpenBrowser.BuildInfo.Version;
        private static string Root
        {
            get
            {
                string custom = Environment.GetEnvironmentVariable("OPENBROWSER_ROOT");
                if (!string.IsNullOrEmpty(custom)) return custom;
                return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OpenBrowser");
            }
        }
        private static string AppDir { get { return Path.Combine(Root, "app"); } }
        internal static string ExePath { get { return Path.Combine(AppDir, "Open Browser.exe"); } }

        private static string Repo()
        {
            string fromEnv = Environment.GetEnvironmentVariable("OPENBROWSER_REPO");
            if (!string.IsNullOrEmpty(fromEnv)) return fromEnv.Trim();
            try
            {
                string file = Path.Combine(Root, "repo.txt");
                if (File.Exists(file))
                {
                    string value = File.ReadAllText(file).Trim();
                    if (value.Length > 0) return value;
                }
            }
            catch { }
            return DefaultRepo;
        }

        [STAThread]
        private static void Main(string[] args)
        {
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; } catch { }
            bool uninstall = Array.IndexOf(args, "--uninstall") >= 0;
            bool createShortcuts = Array.IndexOf(args, "--no-shortcut") < 0;
            if (uninstall)
            {
                RunUninstall();
                return;
            }

            string localZip = null;
            string version = InstallVersion;
            string repo = Repo();
            foreach (string arg in args)
            {
                if (arg.StartsWith("--zip=", StringComparison.OrdinalIgnoreCase)) localZip = arg.Substring(6).Trim('"');
                else if (arg.StartsWith("--version=", StringComparison.OrdinalIgnoreCase)) version = arg.Substring(10);
                else if (arg.StartsWith("--repo=", StringComparison.OrdinalIgnoreCase)) repo = arg.Substring(7);
            }

            if (string.IsNullOrEmpty(localZip))
            {
                try
                {
                    string beside = Path.Combine(Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location), "OpenBrowser-App.zip");
                    if (File.Exists(beside)) localZip = beside;
                }
                catch { }
            }

            if (Array.IndexOf(args, "--silent") >= 0)
            {
                try
                {
                    Install(localZip, version, repo, delegate(string text) { }, delegate(int value) { }, createShortcuts);
                }
                catch (Exception error)
                {
                    try { File.WriteAllText(Path.Combine(Path.GetTempPath(), "openbrowser-install-error.txt"), error.ToString()); } catch { }
                    Environment.Exit(1);
                }
                return;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new SetupForm(localZip, version, repo));
        }

        internal static void Install(string localZip, string version, string repo, Action<string> status, Action<int> progress, bool createShortcuts = true)
        {
            Directory.CreateDirectory(Root);
            HideFolder(Root);
            string zipPath = localZip;
            string temp = null;
            if (string.IsNullOrEmpty(zipPath))
            {
                if (repo.IndexOf('/') < 0)
                    throw new InvalidOperationException("Не указан репозиторий обновлений. Положите OpenBrowser-App.zip рядом с установщиком.");
                temp = Path.Combine(Path.GetTempPath(), "openbrowser-app.zip");
                string url = "https://github.com/" + repo + "/releases/latest/download/OpenBrowser-App.zip";
                status("Скачиваем приложение…");
                using (WebClient client = new WebClient())
                {
                    client.Headers.Add("User-Agent", "OpenBrowser-Setup/1.0");
                    client.DownloadProgressChanged += delegate(object sender, DownloadProgressChangedEventArgs e)
                    {
                        if (progress != null) progress(e.ProgressPercentage > 96 ? 96 : e.ProgressPercentage);
                    };
                    client.DownloadFile(url, temp);
                }
                zipPath = temp;
            }

            status("Распаковываем файлы…");
            if (Directory.Exists(AppDir))
            {
                try { Directory.Delete(AppDir, true); }
                catch { }
            }
            Directory.CreateDirectory(AppDir);
            ZipFile.ExtractToDirectory(zipPath, AppDir);
            HideFolder(AppDir);
            if (temp != null)
            {
                try { File.Delete(temp); } catch { }
            }

            if (!File.Exists(ExePath))
            {
                string found = FindExe(AppDir);
                if (found == null) throw new InvalidOperationException("В архиве нет Open Browser.exe");
                string dir = Path.GetDirectoryName(found);
                if (!string.Equals(dir, AppDir, StringComparison.OrdinalIgnoreCase))
                {
                    foreach (string file in Directory.GetFiles(dir)) File.Copy(file, Path.Combine(AppDir, Path.GetFileName(file)), true);
                    foreach (string sub in Directory.GetDirectories(dir)) CopyDir(sub, Path.Combine(AppDir, Path.GetFileName(sub)));
                }
            }

            status("Создаём ярлыки…");
            File.WriteAllText(Path.Combine(Root, "version.txt"), version);
            File.WriteAllText(Path.Combine(Root, "repo.txt"), repo);
            if (createShortcuts && Environment.GetEnvironmentVariable("OPENBROWSER_NO_SHORTCUTS") != "1")
            {
                CreateShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), ProductName + ".lnk"));
                string programs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), ProductName);
                Directory.CreateDirectory(programs);
                CreateShortcut(Path.Combine(programs, ProductName + ".lnk"));
                CreateShortcut(Path.Combine(programs, "Удалить " + ProductName + ".lnk"), true);
            }

            RegisterBrowser();

            string self = Assembly.GetExecutingAssembly().Location;
            string uninstaller = Path.Combine(Root, "Uninstall.exe");
            if (!string.Equals(self, uninstaller, StringComparison.OrdinalIgnoreCase))
            {
                try { File.Copy(self, uninstaller, true); } catch { }
            }
            string selfDir = Path.GetDirectoryName(self);
            string updater = Path.Combine(selfDir, "OpenBrowserUpdater.exe");
            if (File.Exists(updater))
            {
                try { File.Copy(updater, Path.Combine(Root, "OpenBrowserUpdater.exe"), true); } catch { }
            }

            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenBrowser"))
            {
                if (Environment.GetEnvironmentVariable("OPENBROWSER_NO_REGISTRY") != "1")
                {
                    key.SetValue("DisplayName", ProductName);
                    key.SetValue("DisplayVersion", version);
                    key.SetValue("Publisher", "Open Browser");
                    key.SetValue("InstallLocation", AppDir);
                    key.SetValue("DisplayIcon", ExePath);
                    key.SetValue("UninstallString", "\"" + uninstaller + "\" --uninstall");
                    key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                    key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                }
            }
            HideFolder(Root);
            HideFolder(AppDir);
            progress(100);
            status("Готово");
        }

        internal static void RegisterBrowser()
        {
            if (Environment.GetEnvironmentVariable("OPENBROWSER_NO_REGISTRY") == "1") return;
            try
            {
                const string name = "Open Browser";
                const string progId = "OpenBrowserHTML";
                string icon = ExePath + ",0";
                string command = "\"" + ExePath + "\" \"%1\"";
                using (RegistryKey cap = Registry.CurrentUser.CreateSubKey(@"Software\OpenBrowser\Capabilities"))
                {
                    cap.SetValue("ApplicationName", name);
                    cap.SetValue("ApplicationDescription", "Fast browser with protection and assistant");
                    cap.SetValue("ApplicationIcon", icon);
                    using (RegistryKey ua = cap.CreateSubKey("URLAssociations"))
                    {
                        ua.SetValue("http", progId);
                        ua.SetValue("https", progId);
                    }
                }
                using (RegistryKey reg = Registry.CurrentUser.CreateSubKey(@"Software\RegisteredApplications"))
                {
                    reg.SetValue(name, @"Software\OpenBrowser\Capabilities");
                }
                using (RegistryKey cls = Registry.CurrentUser.CreateSubKey(@"Software\Classes\" + progId))
                {
                    cls.SetValue("", name + " HTML Document");
                    cls.SetValue("FriendlyTypeName", name + " HTML Document");
                    cls.SetValue("URL Protocol", "");
                    using (RegistryKey di = cls.CreateSubKey("DefaultIcon")) di.SetValue("", icon);
                    using (RegistryKey cmd = cls.CreateSubKey(@"shell\open\command")) cmd.SetValue("", command);
                }
                using (RegistryKey client = Registry.CurrentUser.CreateSubKey(@"Software\Clients\StartMenuInternet\Open Browser"))
                {
                    client.SetValue("", name);
                    using (RegistryKey di = client.CreateSubKey("DefaultIcon")) di.SetValue("", icon);
                    using (RegistryKey cmd = client.CreateSubKey(@"shell\open\command")) cmd.SetValue("", "\"" + ExePath + "\"");
                    using (RegistryKey cap = client.CreateSubKey("Capabilities"))
                    {
                        cap.SetValue("ApplicationName", name);
                        cap.SetValue("ApplicationDescription", "Fast browser with protection and assistant");
                        cap.SetValue("ApplicationIcon", icon);
                        using (RegistryKey ua = cap.CreateSubKey("URLAssociations"))
                        {
                            ua.SetValue("http", progId);
                            ua.SetValue("https", progId);
                        }
                    }
                }
            }
            catch { }
        }

        internal static void UnregisterBrowser()
        {
            try
            {
                using (RegistryKey reg = Registry.CurrentUser.OpenSubKey(@"Software\RegisteredApplications", true))
                {
                    if (reg != null) reg.DeleteValue("Open Browser", false);
                }
                Registry.CurrentUser.DeleteSubKeyTree(@"Software\OpenBrowser", false);
                Registry.CurrentUser.DeleteSubKeyTree(@"Software\Clients\StartMenuInternet\Open Browser", false);
                Registry.CurrentUser.DeleteSubKeyTree(@"Software\Classes\OpenBrowserHTML", false);
            }
            catch { }
        }

        private static void HideFolder(string path)
        {
            for (int attempt = 0; attempt < 8; attempt++)
            {
                try
                {
                    File.SetAttributes(path, FileAttributes.Hidden | FileAttributes.Directory);
                    if ((File.GetAttributes(path) & FileAttributes.Hidden) != 0) return;
                }
                catch { }
                Thread.Sleep(150);
            }
        }

        private static string FindExe(string dir)
        {
            string[] files = Directory.GetFiles(dir, "*.exe", SearchOption.AllDirectories);
            foreach (string file in files)
            {
                if (string.Equals(Path.GetFileName(file), "Open Browser.exe", StringComparison.OrdinalIgnoreCase)) return file;
            }
            return files.Length > 0 ? files[0] : null;
        }

        private static void CopyDir(string from, string to)
        {
            Directory.CreateDirectory(to);
            foreach (string file in Directory.GetFiles(from)) File.Copy(file, Path.Combine(to, Path.GetFileName(file)), true);
            foreach (string sub in Directory.GetDirectories(from)) CopyDir(sub, Path.Combine(to, Path.GetFileName(sub)));
        }

        internal static void CreateShortcut(string path, bool uninstall = false)
        {
            try
            {
                Type shellType = Type.GetTypeFromProgID("WScript.Shell");
                object shell = Activator.CreateInstance(shellType);
                object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { path });
                Type shortcutType = shortcut.GetType();
                if (uninstall)
                {
                    shortcutType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { Path.Combine(Root, "Uninstall.exe") });
                    shortcutType.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut, new object[] { "--uninstall" });
                }
                else
                {
                    shortcutType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { ExePath });
                }
                shortcutType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { AppDir });
                shortcutType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { ExePath + ",0" });
                shortcutType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { ProductName });
                shortcutType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
            }
            catch { }
        }

        private static void RunUninstall()
        {
            Application.EnableVisualStyles();
            DialogResult answer = MessageBox.Show(
                "Удалить Open Browser с этого компьютера?",
                "Удаление Open Browser",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Question);
            if (answer != DialogResult.Yes) return;

            DialogResult profile = MessageBox.Show(
                "Удалить также историю, пароли и настройки профиля?",
                "Профиль",
                MessageBoxButtons.YesNo,
                MessageBoxIcon.Question);

            try
            {
                string desktop = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), ProductName + ".lnk");
                if (File.Exists(desktop)) File.Delete(desktop);
                string programs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), ProductName);
                if (Directory.Exists(programs)) Directory.Delete(programs, true);
                Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\OpenBrowser", false);
                UnregisterBrowser();
                if (profile == DialogResult.Yes)
                {
                    string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Code Browser");
                    if (Directory.Exists(data)) Directory.Delete(data, true);
                    string legacy = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Open Browser");
                    if (Directory.Exists(legacy)) Directory.Delete(legacy, true);
                }
                if (Directory.Exists(AppDir)) Directory.Delete(AppDir, true);
            }
            catch { }

            try
            {
                string self = Assembly.GetExecutingAssembly().Location;
                try { if (Directory.Exists(Root)) File.SetAttributes(Root, FileAttributes.Directory); } catch { }
                string cmd = "/c ping 127.0.0.1 -n 2 > nul & attrib -h -r -s \"" + Root + "\" & del /f /q \"" + self + "\" & rmdir /s /q \"" + Root + "\"";
                Process.Start(new ProcessStartInfo("cmd.exe", cmd) { WindowStyle = ProcessWindowStyle.Hidden, CreateNoWindow = true });
            }
            catch { }
            MessageBox.Show("Open Browser удалён.", "Готово", MessageBoxButtons.OK, MessageBoxIcon.Information);
        }
    }

    internal sealed class SetupForm : Form
    {
        private readonly string localZip;
        private readonly string version;
        private readonly string repo;
        private readonly Label statusLabel;
        private readonly ProgressBar bar;
        private readonly Button installButton;
        private bool createShortcuts = true;

        internal SetupForm(string localZip, string version, string repo)
        {
            this.localZip = localZip;
            this.version = version;
            this.repo = repo;
            Text = "Установка Open Browser";
            ClientSize = new Size(520, 286);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            BackColor = Color.FromArgb(16, 16, 20);
            ForeColor = Color.White;
            Font = new Font("Segoe UI", 9.5f);
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            Label title = new Label();
            title.Text = "Open Browser";
            title.Font = new Font("Segoe UI Semibold", 20f);
            title.ForeColor = Color.White;
            title.AutoSize = true;
            title.Location = new Point(34, 30);
            Controls.Add(title);

            Label note = new Label();
            note.Text = "Быстрый браузер с защитой и помощником.\nУстановится в папку пользователя. Его можно назначить браузером по умолчанию.";
            note.ForeColor = Color.FromArgb(170, 170, 182);
            note.AutoSize = true;
            note.Location = new Point(38, 76);
            Controls.Add(note);

            statusLabel = new Label();
            statusLabel.Text = "Нажмите «Установить», чтобы продолжить.";
            statusLabel.ForeColor = Color.FromArgb(200, 200, 210);
            statusLabel.AutoSize = false;
            statusLabel.Size = new Size(444, 22);
            statusLabel.Location = new Point(38, 142);
            Controls.Add(statusLabel);

            bar = new ProgressBar();
            bar.Minimum = 0;
            bar.Maximum = 100;
            bar.Style = ProgressBarStyle.Continuous;
            bar.Size = new Size(444, 10);
            bar.Location = new Point(38, 168);
            Controls.Add(bar);

            installButton = new Button();
            installButton.Text = "Установить";
            installButton.Size = new Size(150, 38);
            installButton.Location = new Point(332, 220);
            installButton.BackColor = Color.FromArgb(126, 108, 255);
            installButton.ForeColor = Color.White;
            installButton.FlatStyle = FlatStyle.Flat;
            installButton.FlatAppearance.BorderSize = 0;
            installButton.Click += InstallClick;
            Controls.Add(installButton);

            Button cancel = new Button();
            cancel.Text = "Отмена";
            cancel.Size = new Size(110, 38);
            cancel.Location = new Point(210, 220);
            cancel.BackColor = Color.FromArgb(32, 32, 38);
            cancel.ForeColor = Color.White;
            cancel.FlatStyle = FlatStyle.Flat;
            cancel.FlatAppearance.BorderColor = Color.FromArgb(58, 58, 66);
            cancel.Click += delegate { Close(); };
            Controls.Add(cancel);

            Shown += delegate
            {
                DialogResult shortcutAnswer = MessageBox.Show(
                    "Создать ярлык Open Browser на рабочем столе и в меню «Пуск»?",
                    "Ярлык",
                    MessageBoxButtons.YesNo,
                    MessageBoxIcon.Question);
                createShortcuts = shortcutAnswer == DialogResult.Yes;
                BeginInvoke(new Action(delegate
                {
                    if (installButton.Enabled) InstallClick(installButton, EventArgs.Empty);
                }));
            };
        }

        private void InstallClick(object sender, EventArgs e)
        {
            installButton.Enabled = false;
            installButton.Text = "Установка…";
            new Thread(delegate()
            {
                try
                {
                    Program.Install(localZip, version, repo,
                        delegate(string text) { UI(delegate { statusLabel.Text = text; }); },
                        delegate(int value) { UI(delegate { bar.Value = value; }); },
                        createShortcuts);
                    UI(delegate
                    {
                        installButton.Text = "Готово";
                        installButton.Enabled = true;
                        installButton.Click -= InstallClick;
                        installButton.Click += delegate
                        {
                            try { Process.Start(Program.ExePath); }
                            catch { }
                            Close();
                        };
                        statusLabel.Text = "Установлено. Нажмите «Готово», чтобы запустить.";
                    });
                }
                catch (Exception error)
                {
                    UI(delegate
                    {
                        installButton.Enabled = true;
                        statusLabel.Text = "Ошибка: " + error.Message;
                        MessageBox.Show(error.Message, "Не удалось установить", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    });
                }
            }).Start();
        }

        private void UI(Action action)
        {
            if (InvokeRequired) BeginInvoke(action);
            else action();
        }
    }
}
