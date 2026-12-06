using Microsoft.Extensions.Configuration;
using Npgsql;

namespace RogAdmin.Infrastructure.Persistence;

public enum DatabaseProviderKind
{
    SqlServer,
    Sqlite,
    PostgreSql
}

public sealed record ResolvedDatabaseConfig(DatabaseProviderKind Provider, string ConnectionString);

/// <summary>
/// Phân giải cấu hình provider (PostgreSql | Sqlite | SqlServer) và connection string,
/// hỗ trợ cả URI dạng postgresql://... từ Supabase / Render DATABASE_URL.
/// </summary>
public static class DatabaseConfigResolver
{
    public static ResolvedDatabaseConfig Resolve(IConfiguration configuration)
    {
        var rawProvider = (configuration["Database:Provider"] ?? "").Trim();
        var postgresCandidate = FirstNonEmpty(
            configuration.GetConnectionString("Postgres"),
            configuration.GetConnectionString("PostgreSql"),
            configuration["DATABASE_URL"]);

        DatabaseProviderKind provider;
        if (IsPostgresName(rawProvider))
        {
            provider = DatabaseProviderKind.PostgreSql;
        }
        else if (!string.IsNullOrWhiteSpace(postgresCandidate) && LooksLikePostgresConnection(postgresCandidate))
        {
            // Cho phép chỉ cần set DATABASE_URL (hoặc ConnectionStrings__Postgres) trên Render là tự dùng PostgreSQL
            provider = DatabaseProviderKind.PostgreSql;
        }
        else if (rawProvider.Equals("Sqlite", StringComparison.OrdinalIgnoreCase))
        {
            provider = DatabaseProviderKind.Sqlite;
        }
        else
        {
            provider = DatabaseProviderKind.SqlServer;
        }

        var connectionString = provider switch
        {
            DatabaseProviderKind.PostgreSql => NormalizePostgresConnectionString(postgresCandidate),
            DatabaseProviderKind.Sqlite => configuration.GetConnectionString("Sqlite"),
            _ => configuration.GetConnectionString("SqlServer")
        };

        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"Thiếu connection string cho provider '{provider}'. Kiểm tra ConnectionStrings hoặc DATABASE_URL.");
        }

        return new ResolvedDatabaseConfig(provider, connectionString);
    }

    private static bool IsPostgresName(string value) =>
        value.Equals("Postgres", StringComparison.OrdinalIgnoreCase)
        || value.Equals("PostgreSql", StringComparison.OrdinalIgnoreCase)
        || value.Equals("Npgsql", StringComparison.OrdinalIgnoreCase);

    private static bool LooksLikePostgresConnection(string value) =>
        value.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase)
        || value.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase)
        || value.Contains("Host=", StringComparison.OrdinalIgnoreCase);

    private static string? FirstNonEmpty(params string?[] values) =>
        values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v))?.Trim();

    private static string NormalizePostgresConnectionString(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return string.Empty;
        }

        if (raw.Contains("[YOUR-DATABASE-PASSWORD]", StringComparison.OrdinalIgnoreCase)
            || raw.Contains("[YOUR-PASSWORD]", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "DATABASE_URL / ConnectionStrings__Postgres vẫn đang chứa placeholder mật khẩu. " +
                "Hãy thay [YOUR-DATABASE-PASSWORD] bằng mật khẩu database Supabase thật.");
        }

        NpgsqlConnectionStringBuilder builder;
        if (raw.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase)
            || raw.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        {
            var uri = new Uri(raw);
            builder = new NpgsqlConnectionStringBuilder
            {
                Host = uri.Host,
                Port = uri.IsDefaultPort || uri.Port <= 0 ? 5432 : uri.Port,
                Database = string.IsNullOrWhiteSpace(uri.AbsolutePath.Trim('/'))
                    ? "postgres"
                    : Uri.UnescapeDataString(uri.AbsolutePath.TrimStart('/')),
                Pooling = true
            };

            if (!string.IsNullOrEmpty(uri.UserInfo))
            {
                var idx = uri.UserInfo.IndexOf(':');
                if (idx >= 0)
                {
                    builder.Username = Uri.UnescapeDataString(uri.UserInfo[..idx]);
                    builder.Password = Uri.UnescapeDataString(uri.UserInfo[(idx + 1)..]);
                }
                else
                {
                    builder.Username = Uri.UnescapeDataString(uri.UserInfo);
                }
            }

            if (!string.IsNullOrEmpty(uri.Query))
            {
                foreach (var pair in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
                {
                    var kv = pair.Split('=', 2);
                    var key = Uri.UnescapeDataString(kv[0]).ToLowerInvariant();
                    var val = kv.Length > 1 ? Uri.UnescapeDataString(kv[1]) : "";
                    if (key == "sslmode" && Enum.TryParse<SslMode>(val, true, out var sslMode))
                    {
                        builder.SslMode = sslMode;
                    }
                }
            }
        }
        else
        {
            builder = new NpgsqlConnectionStringBuilder(raw)
            {
                Pooling = true
            };
        }

        var isLocal = builder.Host is "localhost" or "127.0.0.1" or "::1";
        if (!isLocal && builder.SslMode == SslMode.Prefer)
        {
            builder.SslMode = SslMode.Require;
        }

        if (builder.Port == 6543)
        {
            // Hỗ trợ Supabase Transaction Pooler (port 6543) nếu người dùng cấu hình cổng này
            builder.NoResetOnClose = true;
            builder.MaxAutoPrepare = 0;
        }

        return builder.ConnectionString;
    }
}
