using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace OpenBrowserManager
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; } catch { }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new ManagerForm());
        }
    }

    internal sealed class GitResult
    {
        public int ExitCode;
        public string Out = "";
        public string Err = "";
        public bool TimedOut;

        public bool Ok { get { return !TimedOut && ExitCode == 0; } }

        public string Text
        {
            get
            {
                string text = ((Out ?? "") + "\r\n" + (Err ?? "")).Trim();
                return text;
            }
        }
    }

    internal sealed class CheckResult
    {
        public bool Installed;
        public string InstalledVersion = "";
        public string InstalledExe = "";
        public bool Running;
        public int Processes;
        public string ProjectVersion = "";
        public bool InSync;
        public int DiffCount;
        public string DiffPreview = "";
        public bool IsRepo;
        public string GitError = "";
        public string LastCommit = "";
        public int ChangedCount;
        public string ChangesPreview = "";
        public int Ahead;
        public int Behind;
        public string RemoteError = "";
        public string LatestRelease = "";

        public bool HasUnpublished { get { return ChangedCount > 0 || Ahead > 0; } }
    }

    internal sealed class PublishResult
    {
        public bool Ok;
        public bool Published;
        public string Message = "";
        public string Details = "";
    }

    internal sealed class ManagerForm : Form
    {
        private static readonly Color ColBg = Color.FromArgb(21, 22, 29);
        private static readonly Color ColPanel = Color.FromArgb(28, 30, 40);
        private static readonly Color ColButton = Color.FromArgb(42, 45, 60);
        private static readonly Color ColButtonHover = Color.FromArgb(54, 58, 78);
        private static readonly Color ColAccent = Color.FromArgb(124, 108, 255);
        private static readonly Color ColAccentHover = Color.FromArgb(142, 128, 255);
        private static readonly Color ColText = Color.FromArgb(232, 233, 240);
        private static readonly Color ColMuted = Color.FromArgb(154, 160, 180);
        private static readonly Color ColGood = Color.FromArgb(110, 220, 150);
        private static readonly Color ColWarn = Color.FromArgb(255, 190, 90);
        private static readonly Color ColBad = Color.FromArgb(255, 125, 125);

        private readonly string installedRoot;
        private readonly string installedApp;
        private readonly string installedExe;
        private readonly string installedResources;
        private readonly string projectRoot;
        private readonly string gitExe;
        private readonly string repoName;

        private ListView statusList;
        private ListViewItem[] statusRows;
        private Button btnCheck;
        private Button btnOpen;
        private Button btnApply;
        private Button btnPublish;
        private TextBox txtMessage;
        private TextBox txtLog;
        private CheckBox chkApply;
        private CheckBox chkOpen;
        private CheckBox chkAuto;
        private Timer autoTimer;

        private bool busy;
        private CheckResult lastCheck;
        private string lastBackupPath = "";

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        public ManagerForm()
        {
            installedRoot = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OpenBrowser");
            installedApp = Path.Combine(installedRoot, "app");
            installedExe = Path.Combine(installedApp, "Open Browser.exe");
            installedResources = Path.Combine(installedApp, "resources", "app");
            projectRoot = DetectProjectRoot();
            gitExe = DetectGit();
            repoName = DetectRepoName();

            BuildUi();

            Log("Центр обновлений Open Browser запущен.");
            Log("Проект: " + projectRoot);
            Log(gitExe == null ? "Git не найден — выкладка на GitHub недоступна." : "Git: " + gitExe);

            Shown += async delegate { await CheckAsync(false); };
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            try
            {
                int value = 1;
                DwmSetWindowAttribute(Handle, 20, ref value, 4);
            }
            catch
            {
                /* тёмная строка заголовка поддерживается не везде */
            }
        }

        /* ================= поиск путей ================= */

        private static bool IsProjectDir(string dir)
        {
            try
            {
                string pkg = Path.Combine(dir, "package.json");
                if (!File.Exists(pkg)) return false;
                string text = File.ReadAllText(pkg);
                return text.IndexOf("open-browser", StringComparison.OrdinalIgnoreCase) >= 0;
            }
            catch
            {
                return false;
            }
        }

        private static string DetectProjectRoot()
        {
            string env = Environment.GetEnvironmentVariable("OPENBROWSER_PROJECT");
            if (!string.IsNullOrEmpty(env) && IsProjectDir(env)) return env;

            string dir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
            for (int i = 0; i < 5 && !string.IsNullOrEmpty(dir); i++)
            {
                if (IsProjectDir(dir)) return dir;
                DirectoryInfo parent = Directory.GetParent(dir);
                if (parent == null) break;
                dir = parent.FullName;
            }
            string desktop = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "OpenBrowser-main");
            if (IsProjectDir(desktop)) return desktop;
            return AppDomain.CurrentDomain.BaseDirectory;
        }

        private static string DetectGit()
        {
            string local = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "PortableGit", "cmd", "git.exe");
            if (File.Exists(local)) return local;
            string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
            foreach (string part in pathEnv.Split(';'))
            {
                try
                {
                    string p = part.Trim().Trim('"');
                    if (p.Length == 0) continue;
                    string candidate = Path.Combine(p, "git.exe");
                    if (File.Exists(candidate)) return candidate;
                }
                catch
                {
                    /* пропускаем некорректный элемент PATH */
                }
            }
            string[] candidates = { @"C:\Program Files\Git\cmd\git.exe", @"C:\Program Files (x86)\Git\cmd\git.exe" };
            foreach (string c in candidates)
            {
                if (File.Exists(c)) return c;
            }
            return null;
        }

        private string DetectRepoName()
        {
            try
            {
                if (gitExe != null && Directory.Exists(Path.Combine(projectRoot, ".git")))
                {
                    GitResult g = Git("remote get-url origin", 10000, false);
                    if (g.Ok)
                    {
                        Match m = Regex.Match(g.Out.Trim(), @"github\.com[/:]([^/\s]+/[^/\s]+?)(?:\.git)?$");
                        if (m.Success) return m.Groups[1].Value;
                    }
                }
            }
            catch
            {
                /* берём репозиторий по умолчанию */
            }
            return "viptopchick123-cmd/OpenBrowser";
        }

        /* ================= интерфейс ================= */

        private Button MakeButton(string text, bool primary, int x, int y, int w, int h)
        {
            Button b = new Button();
            b.Text = text;
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderSize = 0;
            b.BackColor = primary ? ColAccent : ColButton;
            b.ForeColor = primary ? Color.White : ColText;
            b.Font = new Font("Segoe UI", 9.75f, FontStyle.Bold);
            b.Cursor = Cursors.Hand;
            b.TabStop = false;
            b.Bounds = new Rectangle(x, y, w, h);
            b.MouseEnter += delegate { if (b.Enabled) b.BackColor = primary ? ColAccentHover : ColButtonHover; };
            b.MouseLeave += delegate { b.BackColor = primary ? ColAccent : ColButton; };
            Controls.Add(b);
            return b;
        }

        private void BuildUi()
        {
            Text = "Open Browser — Центр обновлений";
            ClientSize = new Size(900, 724);
            FormBorderStyle = FormBorderStyle.FixedSingle;
            MaximizeBox = false;
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = ColBg;
            ForeColor = ColText;
            Font = new Font("Segoe UI", 9.5f);
            try
            {
                string ico = Path.Combine(projectRoot, "build", "icon.ico");
                if (File.Exists(ico)) Icon = new Icon(ico);
            }
            catch
            {
                /* без иконки */
            }

            Label title = new Label();
            title.Text = "Центр обновлений Open Browser";
            title.Font = new Font("Segoe UI", 16f, FontStyle.Bold);
            title.ForeColor = ColText;
            title.AutoSize = true;
            title.Location = new Point(20, 12);
            Controls.Add(title);

            Label sub = new Label();
            sub.Text = "Проверяет браузер и проект, применяет изменения и выкладывает обновления на GitHub";
            sub.ForeColor = ColMuted;
            sub.AutoSize = true;
            sub.Location = new Point(23, 49);
            Controls.Add(sub);

            statusList = new ListView();
            statusList.View = View.Details;
            statusList.HeaderStyle = ColumnHeaderStyle.Nonclickable;
            statusList.FullRowSelect = true;
            statusList.MultiSelect = false;
            statusList.HideSelection = false;
            statusList.BorderStyle = BorderStyle.FixedSingle;
            statusList.BackColor = ColPanel;
            statusList.ForeColor = ColText;
            statusList.Font = new Font("Segoe UI", 9.5f);
            statusList.Columns.Add("Что проверяем", 240, HorizontalAlignment.Left);
            statusList.Columns.Add("Состояние", 610, HorizontalAlignment.Left);
            statusList.Bounds = new Rectangle(20, 78, 860, 248);
            Controls.Add(statusList);

            string[] names = new string[]
            {
                "Браузер установлен",
                "Сейчас запущен",
                "Версия в проекте",
                "Установленная копия",
                "Последний коммит",
                "Неопубликованные изменения",
                "Связь с GitHub",
                "Последний релиз на GitHub"
            };
            statusRows = new ListViewItem[names.Length];
            for (int i = 0; i < names.Length; i++)
            {
                statusRows[i] = new ListViewItem(new string[] { names[i], "…" });
                statusRows[i].ForeColor = ColText;
                statusList.Items.Add(statusRows[i]);
            }

            btnCheck = MakeButton("Проверить", false, 20, 340, 130, 36);
            btnCheck.Click += async delegate { await CheckAsync(false); };
            btnOpen = MakeButton("Открыть браузер", false, 160, 340, 170, 36);
            btnOpen.Click += delegate { LaunchBrowser(true); };
            btnApply = MakeButton("Применить изменения в браузере", false, 340, 340, 270, 36);
            btnApply.Click += async delegate { await ApplyAsync(); };

            Label applyHint = new Label();
            applyHint.Text = "копирует src в браузер (с резервной копией)";
            applyHint.ForeColor = ColMuted;
            applyHint.Font = new Font("Segoe UI", 8f);
            applyHint.AutoSize = true;
            applyHint.Location = new Point(622, 351);
            Controls.Add(applyHint);

            Label msgLabel = new Label();
            msgLabel.Text = "Сообщение коммита (можно не заполнять — подставится дата и время):";
            msgLabel.ForeColor = ColMuted;
            msgLabel.AutoSize = true;
            msgLabel.Location = new Point(20, 392);
            Controls.Add(msgLabel);

            txtMessage = new TextBox();
            txtMessage.BorderStyle = BorderStyle.FixedSingle;
            txtMessage.BackColor = ColPanel;
            txtMessage.ForeColor = ColText;
            txtMessage.Font = new Font("Segoe UI", 10f);
            txtMessage.Bounds = new Rectangle(20, 414, 860, 30);
            Controls.Add(txtMessage);

            btnPublish = MakeButton("Выложить на GitHub", true, 20, 460, 240, 40);
            btnPublish.Click += async delegate { await PublishAsync(false); };

            Label publishHint = new Label();
            publishHint.Text = "изменения из папки проекта будут закоммичены и отправлены в ветку main";
            publishHint.ForeColor = ColMuted;
            publishHint.Font = new Font("Segoe UI", 8f);
            publishHint.AutoSize = true;
            publishHint.Location = new Point(274, 472);
            Controls.Add(publishHint);

            chkApply = new CheckBox();
            chkApply.Text = "Перед выкладкой применять изменения к установленному браузеру";
            chkApply.ForeColor = ColText;
            chkApply.AutoSize = true;
            chkApply.Checked = true;
            chkApply.Location = new Point(20, 514);
            Controls.Add(chkApply);

            chkOpen = new CheckBox();
            chkOpen.Text = "Открывать браузер после успешной выкладки";
            chkOpen.ForeColor = ColText;
            chkOpen.AutoSize = true;
            chkOpen.Checked = true;
            chkOpen.Location = new Point(20, 540);
            Controls.Add(chkOpen);

            chkAuto = new CheckBox();
            chkAuto.Text = "Авторежим: сама проверяет каждые 60 секунд и выкладывает, если есть изменения";
            chkAuto.ForeColor = ColText;
            chkAuto.AutoSize = true;
            chkAuto.Checked = false;
            chkAuto.Location = new Point(20, 566);
            chkAuto.CheckedChanged += chkAuto_CheckedChanged;
            Controls.Add(chkAuto);

            Label logLabel = new Label();
            logLabel.Text = "Журнал";
            logLabel.ForeColor = ColMuted;
            logLabel.Font = new Font("Segoe UI", 8f);
            logLabel.AutoSize = true;
            logLabel.Location = new Point(20, 600);
            Controls.Add(logLabel);

            txtLog = new TextBox();
            txtLog.Multiline = true;
            txtLog.ReadOnly = true;
            txtLog.ScrollBars = ScrollBars.Vertical;
            txtLog.BorderStyle = BorderStyle.FixedSingle;
            txtLog.BackColor = ColPanel;
            txtLog.ForeColor = ColText;
            txtLog.Font = new Font("Consolas", 8.75f);
            txtLog.Bounds = new Rectangle(20, 620, 860, 88);
            Controls.Add(txtLog);

            autoTimer = new Timer();
            autoTimer.Interval = 60000;
            autoTimer.Tick += autoTimer_Tick;
        }

        /* ================= журнал и статус ================= */

        private void Log(string text)
        {
            if (txtLog == null) return;
            txtLog.AppendText("[" + DateTime.Now.ToString("HH:mm:ss") + "] " + text + "\r\n");
        }

        private void SetRow(int index, string value, Color color)
        {
            statusRows[index].SubItems[1].Text = value;
            statusRows[index].ForeColor = color;
        }

        private void SetBusy(bool value)
        {
            busy = value;
            btnCheck.Enabled = !value;
            btnOpen.Enabled = !value;
            btnApply.Enabled = !value;
            btnPublish.Enabled = !value;
            txtMessage.Enabled = !value;
            Cursor = value ? Cursors.WaitCursor : Cursors.Default;
        }

        private static string FirstLine(string text)
        {
            if (string.IsNullOrEmpty(text)) return "";
            string[] lines = text.Replace("\r", "").Split('\n');
            foreach (string line in lines)
            {
                string t = line.Trim();
                if (t.Length == 0) continue;
                if (t.StartsWith("info:", StringComparison.OrdinalIgnoreCase)) continue;
                return t.Length > 300 ? t.Substring(0, 300) : t;
            }
            return "";
        }

        /* ================= запуск процессов ================= */

        private GitResult Git(string args, int timeoutMs, bool auth)
        {
            GitResult res = new GitResult();
            if (gitExe == null)
            {
                res.ExitCode = -1;
                res.Err = "Git не найден";
                return res;
            }
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = gitExe;
                /* PortableGit по умолчанию предлагает выбрать credential helper в отдельном окне;
                   явно используем Git Credential Manager, чтобы push не ждал выбора */
                psi.Arguments = "-c credential.helper= -c credential.helper=manager -c core.quotepath=false " + args;
                psi.WorkingDirectory = projectRoot;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.RedirectStandardOutput = true;
                psi.RedirectStandardError = true;
                psi.StandardOutputEncoding = Encoding.UTF8;
                psi.StandardErrorEncoding = Encoding.UTF8;

                string gitDir = Path.GetDirectoryName(gitExe);
                string gitRoot = Path.GetDirectoryName(gitDir);
                string extra = gitDir + ";" + Path.Combine(gitRoot, "ucrt64") + "\\bin;" + Path.Combine(gitRoot, "mingw64") + "\\bin";
                string path = Environment.GetEnvironmentVariable("PATH") ?? "";
                psi.EnvironmentVariables["PATH"] = extra + ";" + path;
                psi.EnvironmentVariables["GIT_TERMINAL_PROMPT"] = "0";
                psi.EnvironmentVariables["GCM_INTERACTIVE"] = "auto";
                psi.EnvironmentVariables["GCM_GITHUB_AUTHMODES"] = "browser";

                Process p = new Process();
                p.StartInfo = psi;
                p.Start();
                Task<string> outTask = p.StandardOutput.ReadToEndAsync();
                Task<string> errTask = p.StandardError.ReadToEndAsync();
                if (!p.WaitForExit(timeoutMs))
                {
                    res.TimedOut = true;
                    try { p.Kill(); } catch { }
                    try { p.WaitForExit(3000); } catch { }
                }
                else
                {
                    res.ExitCode = p.ExitCode;
                }
                try { Task.WaitAll(new Task[] { outTask, errTask }, 5000); } catch { }
                try { if (outTask.IsCompleted) res.Out = outTask.Result ?? ""; } catch { }
                try { if (errTask.IsCompleted) res.Err = errTask.Result ?? ""; } catch { }
            }
            catch (Exception ex)
            {
                res.ExitCode = -1;
                res.Err = ex.Message;
            }
            return res;
        }

        private void LaunchBrowser(bool notify)
        {
            try
            {
                if (!File.Exists(installedExe))
                {
                    Log("Браузер не установлен: " + installedExe);
                    if (notify) MessageBox.Show(this, "Браузер не установлен:\n" + installedExe, "Open Browser", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }
                ProcessStartInfo psi = new ProcessStartInfo(installedExe);
                psi.WorkingDirectory = installedApp;
                psi.UseShellExecute = true;
                Process.Start(psi);
                Log("Браузер открыт: " + installedExe);
            }
            catch (Exception ex)
            {
                Log("Не удалось открыть браузер: " + ex.Message);
                if (notify) MessageBox.Show(this, "Не удалось открыть браузер:\n" + ex.Message, "Open Browser", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        /* ================= сравнение и копирование файлов ================= */

        private static string ReadVersion(string packageJsonPath)
        {
            try
            {
                if (File.Exists(packageJsonPath))
                {
                    string text = File.ReadAllText(packageJsonPath);
                    Match m = Regex.Match(text, "\"version\"\\s*:\\s*\"([^\"]+)\"");
                    if (m.Success) return m.Groups[1].Value;
                }
            }
            catch
            {
                /* ignore */
            }
            return "";
        }

        private static string HashFile(string path)
        {
            using (SHA256 sha = SHA256.Create())
            using (FileStream stream = File.OpenRead(path))
            {
                byte[] hash = sha.ComputeHash(stream);
                return BitConverter.ToString(hash);
            }
        }

        private List<string> ProjectFiles()
        {
            List<string> result = new List<string>();
            string pkg = Path.Combine(projectRoot, "package.json");
            if (File.Exists(pkg)) result.Add("package.json");
            string src = Path.Combine(projectRoot, "src");
            if (Directory.Exists(src))
            {
                foreach (string file in Directory.GetFiles(src, "*", SearchOption.AllDirectories))
                {
                    result.Add(file.Substring(projectRoot.Length).TrimStart('\\'));
                }
            }
            return result;
        }

        private int CompareInstalled(out string preview)
        {
            preview = "";
            if (!File.Exists(installedExe)) return -1;
            List<string> diffs = new List<string>();
            foreach (string rel in ProjectFiles())
            {
                string a = Path.Combine(projectRoot, rel);
                string b = Path.Combine(installedResources, rel);
                try
                {
                    if (!File.Exists(b) || HashFile(a) != HashFile(b)) diffs.Add(rel);
                }
                catch
                {
                    diffs.Add(rel);
                }
            }
            if (diffs.Count > 0)
            {
                int take = Math.Min(3, diffs.Count);
                preview = string.Join(", ", diffs.GetRange(0, take).ToArray());
                if (diffs.Count > take) preview += " и ещё " + (diffs.Count - take);
            }
            return diffs.Count;
        }

        private static int CopyTree(string from, string to)
        {
            int count = 0;
            Directory.CreateDirectory(to);
            foreach (string file in Directory.GetFiles(from))
            {
                File.Copy(file, Path.Combine(to, Path.GetFileName(file)), true);
                count++;
            }
            foreach (string dir in Directory.GetDirectories(from))
            {
                count += CopyTree(dir, Path.Combine(to, Path.GetFileName(dir)));
            }
            return count;
        }

        private int SyncInstalled()
        {
            if (!File.Exists(installedExe)) throw new Exception("Браузер не установлен: " + installedExe);
            string projectSrc = Path.Combine(projectRoot, "src");
            if (!Directory.Exists(projectSrc)) throw new Exception("В проекте нет папки src: " + projectSrc);
            string projectPkg = Path.Combine(projectRoot, "package.json");
            if (!File.Exists(projectPkg)) throw new Exception("В проекте нет package.json");

            string stamp = DateTime.Now.ToString("yyyyMMdd-HHmmss");
            string backup = Path.Combine(installedRoot, "backups", "sync-" + stamp);
            string installedSrc = Path.Combine(installedResources, "src");
            string installedPkg = Path.Combine(installedResources, "package.json");
            Directory.CreateDirectory(backup);
            if (Directory.Exists(installedSrc)) CopyTree(installedSrc, Path.Combine(backup, "src"));
            if (File.Exists(installedPkg)) File.Copy(installedPkg, Path.Combine(backup, "package.json"), true);
            lastBackupPath = backup;

            int copied = CopyTree(projectSrc, installedSrc);
            File.Copy(projectPkg, installedPkg, true);
            return copied + 1;
        }

        /* ================= проверка состояния ================= */

        private string FetchLatestRelease()
        {
            try
            {
                HttpWebRequest req = (HttpWebRequest)WebRequest.Create("https://github.com/" + repoName + "/releases/latest");
                req.AllowAutoRedirect = false;
                req.Timeout = 10000;
                req.ReadWriteTimeout = 10000;
                req.UserAgent = "OpenBrowser-Manager/1.0";
                req.Method = "GET";
                using (HttpWebResponse resp = (HttpWebResponse)req.GetResponse())
                {
                    string loc = resp.Headers["Location"] ?? "";
                    Match m = Regex.Match(loc, @"/releases/tag/([^/?#]+)");
                    if (m.Success) return Uri.UnescapeDataString(m.Groups[1].Value);
                }
                return "релизов пока нет";
            }
            catch
            {
                return "не удалось проверить";
            }
        }

        private void ReadAheadBehind(out int ahead, out int behind)
        {
            ahead = 0;
            behind = 0;
            GitResult g = Git("rev-list --left-right --count HEAD...origin/main", 15000, false);
            if (!g.Ok) return;
            string[] parts = g.Out.Trim().Split(new char[] { ' ', '\t', '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length >= 2)
            {
                int.TryParse(parts[0], out ahead);
                int.TryParse(parts[1], out behind);
            }
        }

        private CheckResult RunCheck()
        {
            CheckResult r = new CheckResult();

            r.InstalledExe = installedExe;
            r.Installed = File.Exists(installedExe);
            if (r.Installed)
            {
                r.InstalledVersion = ReadVersion(installedPkgPath());
                if (r.InstalledVersion.Length == 0)
                {
                    try { r.InstalledVersion = File.ReadAllText(Path.Combine(installedRoot, "version.txt")).Trim(); } catch { }
                }
            }

            try
            {
                Process[] processes = Process.GetProcessesByName("Open Browser");
                r.Processes = processes.Length;
                r.Running = processes.Length > 0;
                foreach (Process p in processes) { try { p.Dispose(); } catch { } }
            }
            catch
            {
                /* ignore */
            }

            r.ProjectVersion = ReadVersion(Path.Combine(projectRoot, "package.json"));
            if (r.ProjectVersion.Length == 0) r.ProjectVersion = "не найден package.json";

            string preview;
            int diff = CompareInstalled(out preview);
            r.DiffCount = diff < 0 ? 0 : diff;
            r.DiffPreview = preview;
            r.InSync = diff == 0;

            if (gitExe != null && Directory.Exists(Path.Combine(projectRoot, ".git")))
            {
                r.IsRepo = true;

                GitResult g = Git("log -1 --pretty=format:%h|%ad|%s --date=format-local:%d.%m.%Y", 15000, false);
                if (g.Ok)
                {
                    string line = g.Out.Trim();
                    string[] parts = line.Split(new char[] { '|' }, 3);
                    if (parts.Length == 3) r.LastCommit = parts[0] + " · " + parts[1] + " · " + parts[2];
                    else r.LastCommit = line;
                }

                g = Git("status --porcelain", 15000, false);
                if (g.Ok)
                {
                    List<string> names = new List<string>();
                    foreach (string raw in g.Out.Replace("\r", "").Split('\n'))
                    {
                        string line = raw.TrimEnd();
                        if (line.Length == 0) continue;
                        string name = line.Length > 3 ? line.Substring(3).Trim().Trim('"') : line.Trim();
                        names.Add(name);
                    }
                    r.ChangedCount = names.Count;
                    if (names.Count > 0)
                    {
                        int take = Math.Min(3, names.Count);
                        r.ChangesPreview = string.Join(", ", names.GetRange(0, take).ToArray());
                        if (names.Count > take) r.ChangesPreview += " и ещё " + (names.Count - take);
                    }
                }

                GitResult f = Git("fetch origin", 30000, true);
                if (!f.Ok)
                {
                    r.RemoteError = f.TimedOut ? "превышено время ожидания" : FirstLine(f.Text);
                    if (r.RemoteError.Length == 0) r.RemoteError = "нет связи с GitHub";
                }
                else
                {
                    int ahead;
                    int behind;
                    ReadAheadBehind(out ahead, out behind);
                    r.Ahead = ahead;
                    r.Behind = behind;
                }
            }
            else
            {
                r.GitError = gitExe == null ? "git не найден" : "папка проекта не является git-репозиторием";
            }

            r.LatestRelease = FetchLatestRelease();
            return r;
        }

        private string installedPkgPath()
        {
            return Path.Combine(installedResources, "package.json");
        }

        private void PaintResult(CheckResult r)
        {
            if (r == null) return;

            if (r.Installed)
            {
                string ver = r.InstalledVersion.Length > 0 ? r.InstalledVersion : "версия неизвестна";
                SetRow(0, "да · версия " + ver + " · " + r.InstalledExe, ColGood);
            }
            else
            {
                SetRow(0, "нет — " + r.InstalledExe, ColBad);
            }

            SetRow(1, r.Running ? "да, процессов: " + r.Processes : "нет", r.Running ? ColGood : ColText);
            SetRow(2, r.ProjectVersion, ColText);

            if (!r.Installed) SetRow(3, "браузер не установлен", ColWarn);
            else if (r.InSync) SetRow(3, "совпадает с проектом", ColGood);
            else SetRow(3, "отличается от проекта: файлов " + r.DiffCount + " (" + r.DiffPreview + ")", ColWarn);

            if (r.IsRepo) SetRow(4, r.LastCommit.Length > 0 ? r.LastCommit : "нет коммитов", ColText);
            else SetRow(4, "недоступно: " + r.GitError, ColBad);

            if (!r.IsRepo) SetRow(5, "недоступно", ColMuted);
            else if (r.ChangedCount > 0) SetRow(5, "есть: файлов " + r.ChangedCount + " (" + r.ChangesPreview + ")", ColWarn);
            else if (r.Ahead > 0) SetRow(5, "есть неотправленные коммиты: " + r.Ahead, ColWarn);
            else SetRow(5, "нет — всё опубликовано", ColGood);

            if (!r.IsRepo) SetRow(6, "недоступно", ColMuted);
            else if (r.RemoteError.Length > 0) SetRow(6, "не удалось проверить: " + r.RemoteError, ColBad);
            else if (r.Behind > 0) SetRow(6, "на GitHub есть новые коммиты: " + r.Behind + " — они будут получены при выкладке", ColWarn);
            else if (r.Ahead > 0) SetRow(6, "локально впереди GitHub на " + r.Ahead + " коммит(ов) — нажмите «Выложить на GitHub»", ColWarn);
            else SetRow(6, "всё опубликовано · ветка main", ColGood);

            SetRow(7, r.LatestRelease, ColText);
        }

        private async Task CheckAsync(bool silent)
        {
            if (busy) return;
            SetBusy(true);
            SetRow(0, "проверяю…", ColMuted);
            try
            {
                CheckResult res = await Task.Run((Func<CheckResult>)RunCheck);
                lastCheck = res;
                PaintResult(res);
            }
            catch (Exception ex)
            {
                Log("Ошибка проверки: " + ex.Message);
            }
            finally
            {
                SetBusy(false);
            }
        }

        /* ================= выкладка обновления ================= */

        private PublishResult PublishCore(string message)
        {
            PublishResult res = new PublishResult();
            if (gitExe == null)
            {
                res.Message = "Git не найден. Установите Git for Windows или PortableGit.";
                return res;
            }
            if (!Directory.Exists(Path.Combine(projectRoot, ".git")))
            {
                res.Message = "Папка проекта не является git-репозиторием: " + projectRoot;
                return res;
            }

            StringBuilder details = new StringBuilder();

            GitResult g = Git("add -A", 30000, false);
            if (!g.Ok)
            {
                res.Message = "git add: " + FirstLine(g.Text);
                res.Details = g.Text;
                return res;
            }

            g = Git("status --porcelain", 15000, false);
            if (!g.Ok)
            {
                res.Message = "git status: " + FirstLine(g.Text);
                return res;
            }
            bool hasStaged = g.Out.Trim().Length > 0;
            bool committed = false;

            if (hasStaged)
            {
                string msgFile = Path.Combine(Path.GetTempPath(), "obmanager-commit-" + Process.GetCurrentProcess().Id + ".txt");
                File.WriteAllText(msgFile, message, new UTF8Encoding(false));
                g = Git("commit -F \"" + msgFile + "\"", 60000, false);
                try { File.Delete(msgFile); } catch { }
                if (!g.Ok)
                {
                    res.Message = "Не удалось создать коммит: " + FirstLine(g.Text);
                    res.Details = g.Text;
                    return res;
                }
                committed = true;
                details.AppendLine("Коммит: " + FirstLine(g.Out.Replace("master", "main")));
            }

            GitResult f = Git("fetch origin", 60000, true);
            if (!f.Ok)
            {
                res.Message = "Не удалось связаться с GitHub: " + FirstLine(f.Text);
                res.Details = details.ToString();
                return res;
            }

            int ahead;
            int behind;
            ReadAheadBehind(out ahead, out behind);

            if (behind > 0)
            {
                details.AppendLine("На GitHub новые коммиты (" + behind + ") — получаю и совмещаю…");
                GitResult pull = Git("pull --rebase --autostash origin main", 180000, true);
                if (!pull.Ok)
                {
                    Git("rebase --abort", 15000, false);
                    res.Message = "Не удалось совместить изменения с GitHub (возможен конфликт): " + FirstLine(pull.Text);
                    res.Details = details.ToString() + "\r\n" + pull.Text;
                    return res;
                }
                ReadAheadBehind(out ahead, out behind);
            }

            if (ahead > 0)
            {
                GitResult push = Git("push origin main", 300000, true);
                if (!push.Ok)
                {
                    res.Message = "Не удалось выложить на GitHub: " + FirstLine(push.Text);
                    res.Details = details.ToString() + "\r\n" + push.Text;
                    return res;
                }
                res.Ok = true;
                res.Published = true;
                res.Message = committed ? "Обновление выложено на GitHub" : "Неотправленные коммиты отправлены на GitHub";
                res.Details = details.ToString();
                return res;
            }

            res.Ok = true;
            res.Published = committed;
            res.Message = committed ? "Коммит создан, но отправлять нечего" : "Изменений для публикации нет";
            res.Details = details.ToString();
            return res;
        }

        private async Task ApplyAsync()
        {
            if (busy) return;
            SetBusy(true);
            try
            {
                lastBackupPath = "";
                int copied = await Task.Run((Func<int>)SyncInstalled);
                Log("Установленная копия обновлена из проекта: файлов " + copied + ".");
                Log("Резервная копия: " + lastBackupPath);
                MessageBox.Show(
                    this,
                    "Изменения применены к установленному браузеру (файлов: " + copied + ").\nЕсли браузер уже открыт — перезапустите его, чтобы увидеть изменения.",
                    "Готово",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information);
            }
            catch (Exception ex)
            {
                Log("Не удалось применить изменения: " + ex.Message);
                MessageBox.Show(this, "Не удалось применить изменения:\n" + ex.Message, "Ошибка", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
            finally
            {
                SetBusy(false);
            }
            await CheckAsync(true);
        }

        private async Task PublishAsync(bool automatic)
        {
            if (busy) return;
            SetBusy(true);
            PublishResult res = null;
            try
            {
                string message = txtMessage.Text.Trim();
                if (message.Length == 0 || automatic) message = "Обновление Open Browser: " + DateTime.Now.ToString("dd.MM.yyyy HH:mm");

                Log(automatic ? "Авторежим: выкладываю обновление…" : "Выкладываю обновление…");

                if (chkApply.Checked)
                {
                    try
                    {
                        lastBackupPath = "";
                        int copied = await Task.Run((Func<int>)SyncInstalled);
                        Log("Установленная копия обновлена перед выкладкой: файлов " + copied + ".");
                    }
                    catch (Exception ex)
                    {
                        Log("Не удалось обновить установленную копию: " + ex.Message);
                    }
                }

                res = await Task.Run(() => PublishCore(message));
                if (res.Details.Length > 0) Log(res.Details.Trim());
                Log((res.Ok ? "ГОТОВО: " : "ОШИБКА: ") + res.Message);

                if (res.Ok && res.Published)
                {
                    txtMessage.Text = "";
                    if (chkOpen.Checked) LaunchBrowser(false);
                }

                if (!automatic)
                {
                    string boxText = res.Message;
                    if (res.Ok && res.Published) boxText += "\n\nИзменения отправлены в GitHub (ветка main).";
                    MessageBox.Show(this, boxText, res.Ok ? "Готово" : "Ошибка", MessageBoxButtons.OK, res.Ok ? MessageBoxIcon.Information : MessageBoxIcon.Warning);
                }
                else if (!res.Ok)
                {
                    chkAuto.Checked = false;
                    Log("Авторежим остановлен из-за ошибки.");
                }
            }
            catch (Exception ex)
            {
                Log("Ошибка выкладки: " + ex.Message);
                if (!automatic) MessageBox.Show(this, "Ошибка выкладки:\n" + ex.Message, "Ошибка", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
            finally
            {
                SetBusy(false);
            }
            await CheckAsync(true);
        }

        /* ================= авторежим ================= */

        private void chkAuto_CheckedChanged(object sender, EventArgs e)
        {
            if (autoTimer == null) return;
            autoTimer.Enabled = chkAuto.Checked;
            if (chkAuto.Checked)
            {
                Log("Авторежим включён: проверка каждые 60 секунд, выкладка при наличии изменений.");
                autoTimer_Tick(this, EventArgs.Empty);
            }
            else
            {
                Log("Авторежим выключен.");
            }
        }

        private async void autoTimer_Tick(object sender, EventArgs e)
        {
            if (busy || !chkAuto.Checked) return;
            await CheckAsync(true);
            CheckResult check = lastCheck;
            if (check != null && check.HasUnpublished && chkAuto.Checked && !busy)
            {
                Log("Авторежим: найдены неопубликованные изменения.");
                await PublishAsync(true);
            }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (autoTimer != null) autoTimer.Stop();
            base.OnFormClosing(e);
        }
    }
}
