using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Web.Script.Serialization;

namespace OpenBrowserUpdater
{
    internal static class Program
    {
        private const string DefaultRepo = OpenBrowser.BuildInfo.Repo;
        private const string DefaultVersion = OpenBrowser.BuildInfo.Version;
        private const int Interval = 90 * 60 * 1000;

        private static string Root
        {
            get
            {
                string custom = Environment.GetEnvironmentVariable("OPENBROWSER_ROOT");
                if (!string.IsNullOrEmpty(custom)) return custom;
                return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OpenBrowser");
            }
        }

        private static int Main(string[] args)
        {
            try { ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; } catch { }
            int parent = 0;
            foreach (string arg in args)
            {
                if (arg.StartsWith("--parent=", StringComparison.OrdinalIgnoreCase))
                {
                    int.TryParse(arg.Substring(9), out parent);
                }
            }
            try
            {
                while (true)
                {
                    if (parent > 0 && !Alive(parent)) return 0;
                    try { Check(); }
                    catch { }
                    if (parent > 0 && !Alive(parent)) return 0;
                    Thread.Sleep(Interval);
                }
            }
            catch { return 0; }
        }

        private static bool Alive(int pid)
        {
            try { return !Process.GetProcessById(pid).HasExited; }
            catch { return false; }
        }

        private static string Repo()
        {
            string env = Environment.GetEnvironmentVariable("OPENBROWSER_REPO");
            if (!string.IsNullOrEmpty(env)) return env.Trim();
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

        private static string CurrentVersion()
        {
            try
            {
                string file = Path.Combine(Root, "version.txt");
                if (File.Exists(file))
                {
                    string value = File.ReadAllText(file).Trim();
                    if (value.Length > 0) return value;
                }
            }
            catch { }
            return DefaultVersion;
        }

        private static void Check()
        {
            string repo = Repo();
            if (repo.IndexOf('/') < 0) return;
            string url = "https://api.github.com/repos/" + repo + "/releases/latest";
            string body;
            using (WebClient client = new WebClient())
            {
                client.Headers.Add("User-Agent", "OpenBrowser-Updater/1.0");
                client.Headers.Add("Accept", "application/vnd.github+json");
                body = client.DownloadString(url);
            }
            JavaScriptSerializer serializer = new JavaScriptSerializer();
            Dictionary<string, object> release = serializer.Deserialize<Dictionary<string, object>>(body);
            string tag = Convert.ToString(release.ContainsKey("tag_name") ? release["tag_name"] : "");
            tag = tag.TrimStart('v', 'V');
            if (tag.Length == 0) return;
            if (!Newer(tag, CurrentVersion())) return;

            string assetName = null;
            string assetUrl = null;
            object assetsObject;
            if (release.TryGetValue("assets", out assetsObject))
            {
                object[] assets = assetsObject as object[];
                if (assets != null)
                {
                    foreach (object item in assets)
                    {
                        Dictionary<string, object> asset = item as Dictionary<string, object>;
                        if (asset == null) continue;
                        string name = Convert.ToString(asset.ContainsKey("name") ? asset["name"] : "");
                        if (name.EndsWith(".zip", StringComparison.OrdinalIgnoreCase))
                        {
                            assetName = name;
                            assetUrl = Convert.ToString(asset.ContainsKey("browser_download_url") ? asset["browser_download_url"] : "");
                            if (name.IndexOf("app", StringComparison.OrdinalIgnoreCase) >= 0) break;
                        }
                    }
                }
            }
            if (string.IsNullOrEmpty(assetName) || string.IsNullOrEmpty(assetUrl)) return;

            string updates = Path.Combine(Root, "updates");
            Directory.CreateDirectory(updates);
            string target = Path.Combine(updates, Sanitize(assetName));
            string readyFile = Path.Combine(Root, "update-ready.json");

            if (!File.Exists(target))
            {
                string temp = target + ".part";
                using (WebClient client = new WebClient())
                {
                    client.Headers.Add("User-Agent", "OpenBrowser-Updater/1.0");
                    client.DownloadFile(assetUrl, temp);
                }
                if (File.Exists(target)) File.Delete(target);
                File.Move(temp, target);
            }

            Dictionary<string, object> ready = new Dictionary<string, object>();
            ready["version"] = tag;
            ready["path"] = target;
            ready["repo"] = repo;
            ready["at"] = DateTime.UtcNow.ToString("o");
            File.WriteAllText(readyFile, serializer.Serialize(ready));
        }

        private static string Sanitize(string name)
        {
            char[] invalid = Path.GetInvalidFileNameChars();
            foreach (char c in invalid)
            {
                name = name.Replace(c, '_');
            }
            return name;
        }

        private static bool Newer(string candidate, string current)
        {
            int[] a = Parts(candidate);
            int[] b = Parts(current);
            int length = Math.Max(a.Length, b.Length);
            for (int i = 0; i < length; i++)
            {
                int left = i < a.Length ? a[i] : 0;
                int right = i < b.Length ? b[i] : 0;
                if (left > right) return true;
                if (left < right) return false;
            }
            return false;
        }

        private static int[] Parts(string value)
        {
            List<int> parts = new List<int>();
            string[] chunks = value.Split('.', '-', '+');
            foreach (string chunk in chunks)
            {
                int number;
                parts.Add(int.TryParse(chunk, out number) ? number : 0);
            }
            return parts.ToArray();
        }
    }
}
