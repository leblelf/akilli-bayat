using System.Globalization;

namespace AkilliBayatAdmin.Services;

public static class BayatMapLocation
{
    public const double Latitude = 40.642577;
    public const double Longitude = 34.258556;
    public const int Zoom = 16;
    public static string Coordinates => Latitude.ToString("F6", CultureInfo.InvariantCulture)
        + ", " + Longitude.ToString("F6", CultureInfo.InvariantCulture);
    public static Uri CenterUri(bool satellite = false) => new(
        "https://www.google.com/maps/@?api=1&map_action=map&center="
        + Uri.EscapeDataString(Coordinates.Replace(" ", "")) + "&zoom=" + Zoom
        + "&basemap=" + (satellite ? "satellite" : "roadmap") + "&hl=tr");
    public static Uri SearchUri(string neighborhood, string? street = null) => new(
        "https://www.google.com/maps/search/?api=1&query=" +
        Uri.EscapeDataString(string.Join(" ", new[] { street, neighborhood, "Bayat Çorum Türkiye" }
            .Where(value => !string.IsNullOrWhiteSpace(value)))) + "&hl=tr");
    public static Uri DirectionsUri => new(
        "https://www.google.com/maps/dir/?api=1&destination=" +
        Uri.EscapeDataString(Coordinates.Replace(" ", "")) + "&hl=tr");
}
