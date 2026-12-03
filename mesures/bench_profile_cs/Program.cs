// Reproduction de ProfileReader.cs (realworld-apps/aspnetcore-realworld-example-app, commit 0b35992, MIT)
// sous .NET 8 : même modèle Person / FollowedPeople, même mapping EF Core, même requête.
// Mesure : lectures de ligne par la base (DataReaderClosingEventData.ReadCount, lecture finale comprise), requêtes SQL, temps.
// Lancer : dotnet run -c Release   (depuis mesures/bench_profile_cs)
using System.Data.Common;
using System.Diagnostics;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

const int ABONNEMENTS = 200, ABONNES = 500, RUNS = 30;

using var connexion = new SqliteConnection("Data Source=:memory:");
connexion.Open();
var compteur = new Compteur();
var options = new DbContextOptionsBuilder<Ctx>().UseSqlite(connexion).AddInterceptors(compteur).Options;

using (var ctx = new Ctx(options))
{
    ctx.Database.EnsureCreated();
    // Personne 1 = utilisateur connecté. Il suit 200 personnes (2..201) et 500 personnes le suivent (202..701).
    for (int i = 1; i <= 1 + ABONNEMENTS + ABONNES; i++) ctx.Persons.Add(new Person { PersonId = i, Username = $"u{i}" });
    for (int t = 2; t <= 1 + ABONNEMENTS; t++) ctx.FollowedPeople.Add(new FollowedPeople { ObserverId = 1, TargetId = t });
    for (int o = 2 + ABONNEMENTS; o <= 1 + ABONNEMENTS + ABONNES; o++) ctx.FollowedPeople.Add(new FollowedPeople { ObserverId = o, TargetId = 1 });
    ctx.SaveChanges();
}

// AVANT : code d'origine (ProfileReader.cs, lignes 36-49)
async Task<bool> Avant(int currentPersonId, int personId)
{
    using var context = new Ctx(options);
    var currentPerson = await context
        .Persons.Include(x => x.Following)
        .Include(x => x.Followers)
        .FirstOrDefaultAsync(x => x.PersonId == currentPersonId);
    if (currentPerson is null) throw new Exception("user not found");
    return currentPerson.Followers.Any(x => x.TargetId == personId);
}

// APRÈS : correction proposée par le skill (fiche CHARGEMENT-EXCESSIF) : poser la question à la base.
async Task<bool> Apres(int currentPersonId, int personId)
{
    using var context = new Ctx(options);
    if (!await context.Persons.AnyAsync(x => x.PersonId == currentPersonId)) throw new Exception("user not found");
    return await context.FollowedPeople.AnyAsync(x => x.ObserverId == currentPersonId && x.TargetId == personId);
}

// Résultat identique sur des cas suivis / non suivis / dans l'autre sens
foreach (var cible in new[] { 2, 150, 201, 202, 500, 701 })
{
    bool a = await Avant(1, cible), b = await Apres(1, cible);
    if (a != b) throw new Exception($"résultat différent pour {cible}");
}
Console.WriteLine("Résultat identique (6 cas) : OK");

async Task Mesurer(string nom, Func<int, int, Task<bool>> f)
{
    await f(1, 150); // échauffement
    compteur.Zero();
    await f(1, 150);
    var (lignes, requetes) = (compteur.Lignes, compteur.Requetes);
    var temps = new List<double>();
    for (int r = 0; r < RUNS; r++)
    {
        var sw = Stopwatch.StartNew();
        await f(1, 150);
        temps.Add(sw.Elapsed.TotalMilliseconds);
    }
    temps.Sort();
    Console.WriteLine($"{nom,-6} : {requetes} requête(s) SQL, {lignes,7:N0} lectures de ligne (Read), médiane {temps[RUNS / 2],7:F2} ms ({RUNS} runs)");
}

Console.WriteLine($"Utilisateur connecté : suit {ABONNEMENTS} personnes, suivi par {ABONNES}.");
await Mesurer("AVANT", Avant);
await Mesurer("APRÈS", Apres);

class Compteur : DbCommandInterceptor
{
    public long Lignes; public int Requetes;
    public void Zero() { Lignes = 0; Requetes = 0; }
    public override ValueTask<DbDataReader> ReaderExecutedAsync(DbCommand c, CommandExecutedEventData e, DbDataReader r, CancellationToken t = default)
    { Requetes++; return ValueTask.FromResult(r); }
    public override InterceptionResult DataReaderClosing(DbCommand c, DataReaderClosingEventData e, InterceptionResult r)
    { Lignes += e.ReadCount; return r; }
    public override ValueTask<InterceptionResult> DataReaderClosingAsync(DbCommand c, DataReaderClosingEventData e, InterceptionResult r)
    { Lignes += e.ReadCount; return ValueTask.FromResult(r); }
}

public class Person
{
    public int PersonId { get; init; }
    public string? Username { get; set; }
    public List<FollowedPeople> Following { get; init; } = new();
    public List<FollowedPeople> Followers { get; init; } = new();
}

public class FollowedPeople
{
    public int ObserverId { get; init; }
    public Person? Observer { get; init; }
    public int TargetId { get; init; }
    public Person? Target { get; init; }
}

public class Ctx(DbContextOptions<Ctx> o) : DbContext(o)
{
    public DbSet<Person> Persons => Set<Person>();
    public DbSet<FollowedPeople> FollowedPeople => Set<FollowedPeople>();
    protected override void OnModelCreating(ModelBuilder m)
    {
        // Même mapping que ConduitContext.cs (lignes 82-107)
        m.Entity<FollowedPeople>(b =>
        {
            b.HasKey(t => new { t.ObserverId, t.TargetId });
            b.HasOne(pt => pt.Observer).WithMany(p => p.Followers).HasForeignKey(pt => pt.ObserverId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(pt => pt.Target).WithMany(t => t.Following).HasForeignKey(pt => pt.TargetId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
