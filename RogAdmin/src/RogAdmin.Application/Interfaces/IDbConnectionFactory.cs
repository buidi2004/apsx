using System.Data;

namespace RogAdmin.Application.Interfaces;

/// <summary>Tạo DB connection thuần cho Dapper (hỗ trợ PostgreSQL, SQLite, SQL Server).</summary>
public interface IDbConnectionFactory
{
    IDbConnection CreateConnection();
}
