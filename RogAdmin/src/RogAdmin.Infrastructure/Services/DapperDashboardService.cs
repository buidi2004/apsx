using System.Diagnostics;
using Dapper;
using Microsoft.Extensions.Configuration;
using RogAdmin.Application.Dtos.Dashboard;
using RogAdmin.Application.Dtos.System;
using RogAdmin.Application.Interfaces;
using RogAdmin.Infrastructure.Persistence;

namespace RogAdmin.Infrastructure.Services;

/// <summary>
/// CQRS Read-Side bằng Dapper: gộp 21 truy vấn đếm KPI của Dashboard thành 1 SQL roundtrip duy nhất
/// và cung cấp truy vấn thống kê hệ thống không tracking qua IDbConnectionFactory.
/// </summary>
public sealed class DapperDashboardService(
    IDbConnectionFactory connectionFactory,
    IConfiguration configuration) : IDashboardService, IDapperReadService
{
    public async Task<DashboardStatsDto> GetStatsAsync(CancellationToken ct = default)
    {
        var resolved = DatabaseConfigResolver.Resolve(configuration);
        var isPg = resolved.Provider == DatabaseProviderKind.PostgreSql;
        var isSqlServer = resolved.Provider == DatabaseProviderKind.SqlServer;

        string Q(string ident) => isSqlServer ? $"[{ident}]" : $"\"{ident}\"";
        var bTrue = isPg ? "TRUE" : "1";
        var bFalse = isPg ? "FALSE" : "0";

        var sql = $"""
            SELECT
                CAST((SELECT COUNT(*) FROM {Q("Articles")}) AS INTEGER) AS ArticlesTotal,
                CAST((SELECT COUNT(*) FROM {Q("Articles")} WHERE {Q("Section")} = 'Highlights') AS INTEGER) AS ArticlesHighlights,
                CAST((SELECT COUNT(*) FROM {Q("Articles")} WHERE {Q("Section")} = 'Listing') AS INTEGER) AS ArticlesListing,
                CAST((SELECT COUNT(*) FROM {Q("Articles")} WHERE {Q("IsActive")} = {bTrue}) AS INTEGER) AS ArticlesActive,
                CAST((SELECT COUNT(*) FROM {Q("HeroSlides")}) AS INTEGER) AS HeroSlidesTotal,
                CAST((SELECT COUNT(*) FROM {Q("HeroSlides")} WHERE {Q("IsActive")} = {bTrue}) AS INTEGER) AS HeroSlidesActive,
                CAST((SELECT COUNT(*) FROM {Q("ProductCategories")}) AS INTEGER) AS ProductCategoriesTotal,
                CAST((SELECT COUNT(*) FROM {Q("ProductCategories")} WHERE {Q("IsActive")} = {bTrue}) AS INTEGER) AS ProductCategoriesActive,
                CAST((SELECT COUNT(*) FROM {Q("FooterLinks")}) AS INTEGER) AS FooterLinksTotal,
                CAST((SELECT COUNT(*) FROM {Q("SiteSettings")}) AS INTEGER) AS SiteSettingsTotal,
                CAST((SELECT COUNT(*) FROM {Q("AdminUsers")}) AS INTEGER) AS AdminUsersTotal,
                CAST((SELECT COUNT(*) FROM {Q("Products")}) AS INTEGER) AS ProductsTotal,
                CAST((SELECT COUNT(*) FROM {Q("ProductPrices")} WHERE {Q("StockStatus")} = 0) AS INTEGER) AS ProductsInStock,
                CAST((SELECT COUNT(*) FROM {Q("Dealers")}) AS INTEGER) AS DealersTotal,
                CAST((SELECT COUNT(*) FROM {Q("WarrantyRecords")}) AS INTEGER) AS WarrantyRecordsTotal,
                CAST((SELECT COUNT(*) FROM {Q("Customers")}) AS INTEGER) AS CustomersTotal,
                CAST((SELECT COUNT(*) FROM {Q("Orders")}) AS INTEGER) AS OrdersTotal,
                CAST((SELECT COUNT(*) FROM {Q("Orders")} WHERE {Q("Status")} = 0) AS INTEGER) AS OrdersPending,
                CAST((SELECT COUNT(*) FROM {Q("ProductReviews")} WHERE {Q("IsApproved")} = {bFalse}) AS INTEGER) AS PendingReviewsTotal,
                CAST((SELECT COUNT(*) FROM {Q("ProductPrices")} WHERE {Q("StockQuantity")} <= 3 AND {Q("StockStatus")} = 0) AS INTEGER) AS LowStockProductsTotal,
                CAST((SELECT COUNT(*) FROM {Q("Coupons")}) AS INTEGER) AS CouponsTotal
            """;

        using var conn = connectionFactory.CreateConnection();
        var cmd = new CommandDefinition(sql, cancellationToken: ct);
        return await conn.QuerySingleAsync<DashboardStatsDto>(cmd);
    }

    public async Task<DapperMetricsDto> GetMetricsAsync(CancellationToken ct = default)
    {
        var resolved = DatabaseConfigResolver.Resolve(configuration);
        var isPg = resolved.Provider == DatabaseProviderKind.PostgreSql;
        var isSqlServer = resolved.Provider == DatabaseProviderKind.SqlServer;

        string Q(string ident) => isSqlServer ? $"[{ident}]" : $"\"{ident}\"";
        var bTrue = isPg ? "TRUE" : "1";

        var sql = $"""
            SELECT
                CAST((SELECT COUNT(*) FROM {Q("Products")} WHERE {Q("IsActive")} = {bTrue}) AS INTEGER) AS ActiveProductsCount,
                CAST((SELECT COUNT(*) FROM {Q("ProductSpecs")}) AS INTEGER) AS SpecsCount,
                CAST((SELECT COUNT(*) FROM {Q("Orders")}) AS INTEGER) AS OrdersCount,
                CAST((SELECT COALESCE(SUM({Q("Total")}), 0) FROM {Q("Orders")} WHERE {Q("Status")} <> 4) AS BIGINT) AS TotalRevenueVnd
            """;

        var sw = Stopwatch.StartNew();
        using var conn = connectionFactory.CreateConnection();
        var row = await conn.QuerySingleAsync<MetricsRow>(new CommandDefinition(sql, cancellationToken: ct));
        sw.Stop();

        return new DapperMetricsDto(
            "Dapper 2.1",
            resolved.Provider.ToString(),
            sw.ElapsedMilliseconds,
            row.ActiveProductsCount,
            row.SpecsCount,
            row.OrdersCount,
            row.TotalRevenueVnd);
    }

    private sealed class MetricsRow
    {
        public int ActiveProductsCount { get; set; }
        public int SpecsCount { get; set; }
        public int OrdersCount { get; set; }
        public long TotalRevenueVnd { get; set; }
    }
}
