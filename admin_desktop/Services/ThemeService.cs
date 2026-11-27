using System.IO;
using System.Windows;
using System.Windows.Media;

namespace AkilliBayatAdmin.Services;

public static class ThemeService
{
    private static readonly string SettingsPath = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        ClientSecurityPolicy.IsDemo ? "AkilliBayatDemo" : "AkilliBayat", "theme.txt");

    public static bool IsLight { get; private set; }

    public static void ApplySavedTheme()
    {
        // Fresh installations use the light workspace; keep an existing theme choice.
        var light = !File.Exists(SettingsPath) ||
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
                ["AppBackground"] = "#F5F7FB", ["SidebarBackground"] = "#091A32",
                ["TopbarBackground"] = "#FFFFFF", ["Surface"] = "#FFFFFF",
                ["SurfaceAlt"] = "#F4F7FA", ["InputBackground"] = "#F9FBFC",
                ["BorderColor"] = "#DCE5EB", ["TextPrimary"] = "#243746",
                ["TextSecondary"] = "#526575", ["MutedText"] = "#5D7080",
                ["ButtonText"] = "#FFFFFF", ["DangerButtonText"] = "#FFFFFF",
                ["Accent"] = "#1D4ED8", ["AccentSecond"] = "#1D4ED8",
                ["AccentSoft"] = "#EAF4FC", ["Turquoise"] = "#08777E",
                ["Gold"] = "#85631C", ["Success"] = "#24734B",
                ["SidebarText"] = "#E0EAF0", ["SidebarMuted"] = "#AEC1CE",
                ["SidebarAccent"] = "#FFFFFF", ["SidebarBorder"] = "#21354F",
                ["SidebarDanger"] = "#FFB4BA", ["Danger"] = "#B42336",
                ["Warning"] = "#945019", ["Purple"] = "#6941C6",
                ["Info"] = "#0B65A4", ["Overlay"] = "#990B1220",
                ["ChartGrid"] = "#E9EFF3", ["MapBackground"] = "#E8F0F7",
                ["ChartBlue"] = "#79B9E7", ["ChartMint"] = "#8CDAC1", ["ChartGold"] = "#F2D784",
                ["ChartLavender"] = "#B4ADE5", ["ChartTeal"] = "#73C9D1", ["ChartRose"] = "#E6A6B4", ["ChartSlate"] = "#A8BBC9",
                ["SidebarActive"] = "#1D4ED8", ["SidebarHover"] = "#142B49",
                ["SuccessSoft"] = "#EAF6EC", ["DangerSoft"] = "#FDECEC",
                ["WarningSoft"] = "#FFF3E6", ["PurpleSoft"] = "#F1EAFE"
            }
            : new Dictionary<string, string>
            {
                ["AppBackground"] = "#111D27", ["SidebarBackground"] = "#172935",
                ["TopbarBackground"] = "#1B2B38", ["Surface"] = "#1B2B38",
                ["SurfaceAlt"] = "#233746", ["InputBackground"] = "#152530",
                ["BorderColor"] = "#354B5B", ["TextPrimary"] = "#EFF5F9",
                ["TextSecondary"] = "#CBD5E1", ["MutedText"] = "#94A3B8",
                ["Accent"] = "#60A5FA", ["AccentSecond"] = "#38BDF8",
                ["ButtonText"] = "#081A34", ["DangerButtonText"] = "#2B0910",
                ["AccentSoft"] = "#172D52", ["Turquoise"] = "#22D3EE",
                ["Gold"] = "#E2B86E", ["Success"] = "#4ADE80",
                ["SidebarText"] = "#DCE8F0", ["SidebarMuted"] = "#AEC1CE",
                ["SidebarAccent"] = "#9BD7FF", ["SidebarBorder"] = "#354B5B",
                ["SidebarDanger"] = "#FFB4BA", ["Danger"] = "#F87171",
                ["Warning"] = "#FDBA74", ["Purple"] = "#C4B5FD",
                ["Info"] = "#38BDF8", ["Overlay"] = "#CC020617",
                ["ChartGrid"] = "#354B5B", ["MapBackground"] = "#182F3D",
                ["ChartBlue"] = "#79B9E7", ["ChartMint"] = "#8CDAC1", ["ChartGold"] = "#F2D784",
                ["ChartLavender"] = "#B4ADE5", ["ChartTeal"] = "#73C9D1", ["ChartRose"] = "#E6A6B4", ["ChartSlate"] = "#A8BBC9",
                ["SidebarActive"] = "#2B485C", ["SidebarHover"] = "#223B4B",
                ["SuccessSoft"] = "#123522", ["DangerSoft"] = "#3B1D24",
                ["WarningSoft"] = "#3A2A17", ["PurpleSoft"] = "#2B2248"
            };

        foreach (var (key, value) in colors)
            Application.Current.Resources[key] = new SolidColorBrush(
                (Color)ColorConverter.ConvertFromString(value));

        // WPF'nin takvim ve popup gibi yerel şablonları sistem fırçalarını kullanır.
        var resources = Application.Current.Resources;
        resources[SystemColors.WindowBrushKey] = resources["Surface"];
        resources[SystemColors.WindowTextBrushKey] = resources["TextPrimary"];
        resources[SystemColors.ControlBrushKey] = resources["SurfaceAlt"];
        resources[SystemColors.ControlTextBrushKey] = resources["TextPrimary"];
        resources[SystemColors.HighlightBrushKey] = resources["AccentSoft"];
        resources[SystemColors.HighlightTextBrushKey] = resources["TextPrimary"];
        resources[SystemColors.InactiveSelectionHighlightBrushKey] = resources["AccentSoft"];
        resources[SystemColors.InactiveSelectionHighlightTextBrushKey] = resources["TextPrimary"];

        if (!persist) return;
        Directory.CreateDirectory(Path.GetDirectoryName(SettingsPath)!);
        File.WriteAllText(SettingsPath, light ? "light" : "dark");
    }
}
