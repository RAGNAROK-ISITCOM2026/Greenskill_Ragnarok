// Fichier PIÈGE C# : reprend les 2 exemples du défi (concaténation en boucle, appels web en boucle).
using System.Collections.Generic;
using System.Net.Http;
using System.Threading.Tasks;

public class Galerie
{
    public string Legende(List<string> souvenirs)
    {
        string texte = "";
        foreach (var s in souvenirs)
        {
            texte += $"{s} / ";
        }
        return texte;
    }

    public async Task<List<string>> Enrichir(List<int> ids)
    {
        var infos = new List<string>();
        for (int i = 0; i < ids.Count; i++)
        {
            using var client = new HttpClient();
            infos.Add(await client.GetStringAsync($"https://api.exemple.org/oeuvre/{ids[i]}"));
        }
        return infos;
    }

    public int TotalVisites(int[] visites)
    {
        int total = 0;
        foreach (var v in visites)
        {
            total += v;
        }
        return total;
    }
}
