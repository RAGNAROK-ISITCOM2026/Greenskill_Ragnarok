// Fichier PIÈGE C# : reprend les 2 exemples du défi (concaténation en boucle, appels web en boucle).
// Les commentaires "PIEGE" / "LEURRE" servent au score ; le détecteur ignore les commentaires.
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
            texte += $"{s} / "; // PIEGE CONCAT-BOUCLE
        }
        return texte;
    }

    public async Task<List<string>> Enrichir(List<int> ids)
    {
        var infos = new List<string>();
        for (int i = 0; i < ids.Count; i++)
        {
            using var client = new HttpClient(); // PIEGE CONNEXION-NON-REUTILISEE
            infos.Add(await client.GetStringAsync($"https://api.exemple.org/oeuvre/{ids[i]}")); // PIEGE RESEAU-BOUCLE
        }
        return infos;
    }

    public int TotalVisites(int[] visites)
    {
        int total = 0;
        foreach (var v in visites)
        {
            total += v; // LEURRE CONCAT-BOUCLE
        }
        return total;
    }
}
