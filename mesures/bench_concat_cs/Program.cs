// Mesure CONCAT-BOUCLE en C# : string += contre StringBuilder. Licence MIT.
// Usage : dotnet run -c Release
using System.Diagnostics;
using System.Text;

foreach (int n in new[] { 5, 1_000, 50_000 })
{
    var souvenirs = Enumerable.Range(0, n).Select(i => $"souvenir {i}").ToList();

    var chrono = Stopwatch.StartNew();
    string texte = "";
    foreach (var s in souvenirs) texte += $"{s} / ";
    double avant = chrono.Elapsed.TotalMilliseconds;

    chrono.Restart();
    var sb = new StringBuilder();
    foreach (var s in souvenirs) sb.Append(s).Append(" / ");
    string texte2 = sb.ToString();
    double apres = chrono.Elapsed.TotalMilliseconds;

    if (texte != texte2) throw new Exception("La correction change le résultat !");
    Console.WriteLine($"CONCAT-BOUCLE C# ({n} éléments) — résultat identique : oui — avant (+=) : {avant:F3} ms, après (StringBuilder) : {apres:F3} ms");
}
