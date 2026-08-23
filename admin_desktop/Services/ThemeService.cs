using System.IO;
using System.Windows;
using System.Windows.Media;

namespace AkilliBayatAdmin.Services;

public static class ThemeService
{
    private static readonly string SettingsPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "AkilliBayat", "theme.txt");

    public static bool IsLight { get; private set; }

    public static void ApplySavedTheme()
    {
        var light = File.Exists(SettingsPath) &&
                    File.ReadAllText(SettingsPath).Trim().Equals("light", StringComparison.OrdinalIgnoreCase);
        Apply(light, false);
    }

    public static void Toggle() => Apply(!IsLight, true);

    private static void Apply(bool light, bool persist)
    {
        IsLight = light;
        var colors = light
            ? new Dictionary<string, string>
            {
                ["AppBackground"] = "#F5F7FA", ["SidebarBackground"] = "#FFFFFF",
                ["TopbarBackground"] = "#FFFFFF", ["Surface"] = "#FFFFFF",
                ["SurfaceAlt"] = "#EEF4FB", ["InputBackground"] = "#F8FAFC",
                ["BorderColor"] = "#E5E7EB", ["TextPrimary"] = "#1F2937",
                ["TextSecondary"] = "#6B7280", ["MutedText"] = "#94A3B8",
                ["Accent"] = "#0F3D91", ["AccentSecond"] = "#1976D2",
                ["AccentSoft"] = "#EAF2FF", ["Turquoise"] = "#00ACC1",
                ["Gold"] = "#C59A52", ["Success"] = "#2E7D32",
                ["SidebarText"] = "#475569", ["Danger"] = "#D32F2F",
                ["Warning"] = "#ED6C02", ["Purple"] = "#7C3AED",
                ["Info"] = "#0288D1", ["Overlay"] = "#990B1220",
                ["ChartGrid"] = "#E8EDF4", ["MapBackground"] = "#E8F0F7",
                ["SidebarActive"] = "#EAF2FF", ["SidebarHover"] = "#F3F6FA",
                ["SuccessSoft"] = "#EAF6EC", ["DangerSoft"] = "#FDECEC",
                ["WarningSoft"] = "#FFF3E6", ["PurpleSoft"] = "#F1EAFE"
            }
            : new Dictionary<string, string>
            {
                ["AppBackground"] = "#0B1220", ["SidebarBackground"] = "#0F172A",
                ["TopbarBackground"] = "#111827", ["Surface"] = "#111827",
                ["SurfaceAlt"] = "#172033", ["InputBackground"] = "#0B1324",
                ["BorderColor"] = "#263244", ["TextPrimary"] = "#F8FAFC",
                ["TextSecondary"] = "#CBD5E1", ["MutedText"] = "#94A3B8",
                ["Accent"] = "#60A5FA", ["AccentSecond"] = "#38BDF8",
                ["AccentSoft"] = "#172D52", ["Turquoise"] = "#22D3EE",
                ["Gold"] = "#E2B86E", ["Success"] = "#4ADE80",
                ["SidebarText"] = "#CBD5E1", ["Danger"] = "#F87171",
                ["Warning"] = "#FDBA74", ["Purple"] = "#C4B5FD",
                ["Info"] = "#38BDF8", ["Overlay"] = "#CC020617",
                ["ChartGrid"] = "#263244", ["MapBackground"] = "#121E30",
                ["SidebarActive"] = "#172D52", ["SidebarHover"] = "#172033",
                ["SuccessSoft"] = "#123522", ["DangerSoft"] = "#3B1D24",
                ["WarningSoft"] = "#3A2A17", ["PurpleSoft"] = "#2B2248"
            };

        foreach (var (key, value) in colors)
            Application.Current.Resources[key] = new SolidColorBrush(
                (Color)ColorConverter.ConvertFromString(value));

        if (!persist) return;
        Directory.CreateDirectory(Path.GetDirectoryName(SettingsPath)!);
        File.WriteAllText(SettingsPath, light ? "light" : "dark");
    }
}
