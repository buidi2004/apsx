using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Npgsql;
using RogAdmin.Application.Interfaces;

namespace RogAdmin.Infrastructure.Persistence;

/// <summary>Tạo ADO.NET connection cho Dapper dựa theo provider hiện hành.</summary>
public sealed class DbConnectionFactory(IConfiguration configuration) : IDbConnectionFactory
{
    public IDbConnection CreateConnection()
    {
        var resolved = DatabaseConfigResolver.Resolve(configuration);
        return resolved.Provider switch
        {
            DatabaseProviderKind.PostgreSql => new NpgsqlConnection(resolved.ConnectionString),
            DatabaseProviderKind.Sqlite => new SqliteConnection(resolved.ConnectionString),
            _ => new SqlConnection(resolved.ConnectionString)
        };
    }
}
