using System.Net.Http.Json;
using Dapper;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using RogAdmin.Infrastructure;
using RogAdmin.Application.Dtos.Dashboard;
using RogAdmin.Application.Dtos.System;
using RogAdmin.Application.Interfaces;
using RogAdmin.Application.Services;
using RogAdmin.Domain.Entities;
using RogAdmin.Domain.Enums;
using RogAdmin.Infrastructure.Messaging;
using RogAdmin.Infrastructure.Persistence;
using RogAdmin.Infrastructure.Repositories;
using RogAdmin.Infrastructure.Security;
using RogAdmin.Infrastructure.Services;
using Xunit;

namespace RogAdmin.Tests;

public class ArchitectureIntegrationTests
{
    [Fact]
    public async Task DapperDashboardService_Matches_EfCoreDashboardService_ExactParity()
    {
        var dbPath = Path.Combine(Directory.GetCurrentDirectory(), $"test-dapper-{Guid.NewGuid():N}.db");
        try
        {
            var connStr = $"Data Source={dbPath};Cache=Shared;Mode=ReadWriteCreate;Pooling=True;";
            var cfg = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Database:Provider"] = "Sqlite",
                    ["ConnectionStrings:Sqlite"] = connStr
                })
                .Build();

            var options = new DbContextOptionsBuilder<RogAdminDbContext>()
                .UseSqlite(connStr)
                .Options;

            await using var db = new RogAdminDbContext(options);
            await db.Database.EnsureCreatedAsync();
            await DbSeeder.SeedAsync(db, new Pbkdf2PasswordHasher(), seedDefaultUsers: true);

            var efDashboard = new DashboardService(
                new Repository<Article>(db),
                new Repository<HeroSlide>(db),
                new Repository<ProductCategory>(db),
                new Repository<FooterLink>(db),
                new Repository<SiteSetting>(db),
                new Repository<AdminUser>(db),
                new Repository<Product>(db),
                new Repository<ProductPrice>(db),
                new Repository<Dealer>(db),
                new Repository<WarrantyRecord>(db),
                new Repository<Customer>(db),
                new Repository<Order>(db),
                new Repository<Coupon>(db),
                new ReviewRepository(db));

            var dapperDashboard = new DapperDashboardService(new DbConnectionFactory(cfg), cfg);

            var efStats = await efDashboard.GetStatsAsync();
            var dapperStats = await dapperDashboard.GetStatsAsync();
            var dapperMetrics = await dapperDashboard.GetMetricsAsync();

            Assert.Equal(efStats.ArticlesTotal, dapperStats.ArticlesTotal);
            Assert.Equal(efStats.ArticlesHighlights, dapperStats.ArticlesHighlights);
            Assert.Equal(efStats.ArticlesListing, dapperStats.ArticlesListing);
            Assert.Equal(efStats.ArticlesActive, dapperStats.ArticlesActive);
            Assert.Equal(efStats.HeroSlidesTotal, dapperStats.HeroSlidesTotal);
            Assert.Equal(efStats.HeroSlidesActive, dapperStats.HeroSlidesActive);
            Assert.Equal(efStats.ProductCategoriesTotal, dapperStats.ProductCategoriesTotal);
            Assert.Equal(efStats.ProductCategoriesActive, dapperStats.ProductCategoriesActive);
            Assert.Equal(efStats.FooterLinksTotal, dapperStats.FooterLinksTotal);
            Assert.Equal(efStats.SiteSettingsTotal, dapperStats.SiteSettingsTotal);
            Assert.Equal(efStats.AdminUsersTotal, dapperStats.AdminUsersTotal);
            Assert.Equal(efStats.ProductsTotal, dapperStats.ProductsTotal);
            Assert.Equal(efStats.ProductsInStock, dapperStats.ProductsInStock);
            Assert.Equal(efStats.DealersTotal, dapperStats.DealersTotal);
            Assert.Equal(efStats.WarrantyRecordsTotal, dapperStats.WarrantyRecordsTotal);
            Assert.Equal(efStats.CustomersTotal, dapperStats.CustomersTotal);
            Assert.Equal(efStats.OrdersTotal, dapperStats.OrdersTotal);
            Assert.Equal(efStats.OrdersPending, dapperStats.OrdersPending);
            Assert.Equal(efStats.PendingReviewsTotal, dapperStats.PendingReviewsTotal);
            Assert.Equal(efStats.LowStockProductsTotal, dapperStats.LowStockProductsTotal);
            Assert.Equal(efStats.CouponsTotal, dapperStats.CouponsTotal);

            Assert.Equal("Dapper 2.1", dapperMetrics.Engine);
            Assert.Equal("Sqlite", dapperMetrics.DatabaseProvider);
            Assert.True(dapperMetrics.ActiveProductsCount > 0);
            Assert.True(dapperMetrics.SpecsCount > 0);
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            DeleteSqliteFiles(dbPath);
        }
    }

    [Fact]
    public async Task InMemoryBroker_And_Consumer_EvictsRagCache_OnProductsUpdated()
    {
        var telemetry = new BrokerTelemetry();
        var cache = new MemoryCache(new MemoryCacheOptions());
        cache.Set("rog_chat_rag_catalog_snapshot_v1", "cached-catalog");

        var broker = new InMemoryMessageBroker(telemetry, NullLogger<InMemoryMessageBroker>.Instance);
        var cfg = new ConfigurationBuilder().Build();
        using var hosted = new BrokerConsumerHostedService(
            broker,
            telemetry,
            cache,
            cfg,
            NullLogger<BrokerConsumerHostedService>.Instance);

        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        await hosted.StartAsync(cts.Token);

        await broker.PublishAsync(
            BrokerTopics.ProductsUpdated,
            "rog-test-laptop",
            new { Action = "Updated", Price = 49990000 });

        for (var i = 0; i < 20 && telemetry.ConsumedCount == 0; i++)
        {
            await Task.Delay(25, cts.Token);
        }

        await hosted.StopAsync(CancellationToken.None);

        var status = await broker.GetStatusAsync();
        Assert.Equal("InMemory", status.ActiveProvider);
        Assert.True(status.Connected);
        Assert.Equal(1, status.PublishedCount);
        Assert.Equal(1, status.ConsumedCount);
        Assert.False(cache.TryGetValue("rog_chat_rag_catalog_snapshot_v1", out _));
        Assert.Contains(status.RecentEvents, e => e.Topic == BrokerTopics.ProductsUpdated);
    }

    [Fact]
    public async Task ExternalBrokers_GracefullyFallback_WhenServersOffline()
    {
        var cfg = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["MessageBroker:Redis:ConnectionString"] = "localhost:6399,abortConnect=false,connectTimeout=200",
                ["MessageBroker:RabbitMQ:Uri"] = "amqp://guest:guest@127.0.0.1:5699/",
                ["MessageBroker:Kafka:BootstrapServers"] = "127.0.0.1:9099"
            })
            .Build();

        // 1. Redis offline fallback
        var redisTelemetry = new BrokerTelemetry();
        await using (var redis = new RedisMessageBroker(cfg, redisTelemetry, NullLogger<RedisMessageBroker>.Instance))
        {
            await redis.PublishAsync(BrokerTopics.SystemPing, "test-redis", new { ok = true });
            var st = await redis.GetStatusAsync();
            Assert.Equal("Redis", st.ActiveProvider);
            Assert.True(st.IsExternalBroker);
            Assert.False(st.Connected);
            Assert.Equal(1, st.PublishedCount);
        }

        // 2. RabbitMQ offline fallback
        var rabbitTelemetry = new BrokerTelemetry();
        await using (var rabbit = new RabbitMqMessageBroker(cfg, rabbitTelemetry, NullLogger<RabbitMqMessageBroker>.Instance))
        {
            await rabbit.PublishAsync(BrokerTopics.SystemPing, "test-rabbit", new { ok = true });
            var st = await rabbit.GetStatusAsync();
            Assert.Equal("RabbitMQ", st.ActiveProvider);
            Assert.True(st.IsExternalBroker);
            Assert.False(st.Connected);
            Assert.Equal(1, st.PublishedCount);
        }

        // 3. Kafka offline fallback
        var kafkaTelemetry = new BrokerTelemetry();
        using (var kafka = new KafkaMessageBroker(cfg, kafkaTelemetry, NullLogger<KafkaMessageBroker>.Instance))
        {
            await kafka.PublishAsync(BrokerTopics.SystemPing, "test-kafka", new { ok = true });
            var st = await kafka.GetStatusAsync();
            Assert.Equal("Kafka", st.ActiveProvider);
            Assert.True(st.IsExternalBroker);
            Assert.Equal(1, st.PublishedCount);
        }
    }

    [Fact]
    public async Task ApiEndpoints_EfCoreDapperAndBroker_WorkEndToEnd()
    {
        await using var factory = new WorkspaceSqliteWebAppFactory();
        using var client = factory.CreateClient();

        var loginRes = await client.PostAsJsonAsync("/api/auth/login", new { username = "admin", password = "Admin@123" });
        loginRes.EnsureSuccessStatusCode();
        var loginBody = await loginRes.Content.ReadFromJsonAsync<LoginTokenDto>();
        Assert.False(string.IsNullOrWhiteSpace(loginBody?.Token));

        client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", loginBody!.Token);

        var dash = await client.GetFromJsonAsync<DashboardStatsDto>("/api/admin/dashboard");
        Assert.NotNull(dash);
        Assert.True(dash!.ProductsTotal > 0);

        var pingRes = await client.PostAsJsonAsync("/api/admin/system/broker-test",
            new { topic = BrokerTopics.SystemPing, message = "xunit integration check" });
        pingRes.EnsureSuccessStatusCode();

        var priceRes = await client.PutAsJsonAsync("/api/admin/products/1/price",
            new { price = 45990000m, stockStatus = 0, stockQuantity = 10 });
        priceRes.EnsureSuccessStatusCode();

        await Task.Delay(150);

        var arch = await client.GetFromJsonAsync<SystemArchitectureDto>("/api/admin/system/architecture");
        Assert.NotNull(arch);
        Assert.Contains("EF Core", arch!.WriteOrm);
        Assert.Contains("Dapper", arch.ReadOrm);
        Assert.Equal("InMemory", arch.Broker.ActiveProvider);
        Assert.True(arch.Broker.PublishedCount >= 2);
        Assert.True(arch.Broker.ConsumedCount >= 2);
        Assert.Contains(arch.Broker.RecentEvents, e => e.Topic == BrokerTopics.ProductsUpdated);

        var healthRes = await client.GetAsync("/health");
        healthRes.EnsureSuccessStatusCode();
        Assert.True(healthRes.Headers.TryGetValues("Server-Timing", out var timings));
        Assert.Contains(timings!, t => t.StartsWith("app;dur="));

        var streamRes = await client.PostAsJsonAsync("/api/public/chat/stream", new { message = "Tu van laptop" });
        streamRes.EnsureSuccessStatusCode();
        Assert.Equal("text/event-stream", streamRes.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public void BrokerConfig_ResolvesUpstashRedisAndDiProviders()
    {
        var upstashCfg = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["UPSTASH_REDIS_URL"] = "rediss://default:secret@sample.upstash.io:6379",
                ["Database:Provider"] = "Sqlite",
                ["ConnectionStrings:Sqlite"] = "Data Source=:memory:"
            })
            .Build();

        var parsed = RedisMessageBroker.ResolveRedisConnectionString(upstashCfg);
        Assert.Contains("sample.upstash.io:6379", parsed);
        Assert.Contains("ssl=True", parsed, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("password=secret", parsed);

        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(upstashCfg);
        services.AddLogging();
        services.AddMemoryCache();
        services.AddInfrastructure(upstashCfg);
        using var sp = services.BuildServiceProvider();
        var broker = sp.GetRequiredService<IMessageBroker>();
        Assert.Equal("Redis", broker.ProviderName);

        foreach (var expected in new[] { "InMemory", "Redis", "RabbitMQ", "Kafka" })
        {
            var providerCfg = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["MESSAGE_BROKER_PROVIDER"] = expected,
                    ["Database:Provider"] = "Sqlite",
                    ["ConnectionStrings:Sqlite"] = "Data Source=:memory:"
                })
                .Build();
            var sc = new ServiceCollection();
            sc.AddSingleton<IConfiguration>(providerCfg);
            sc.AddLogging();
            sc.AddMemoryCache();
            sc.AddInfrastructure(providerCfg);
            using var providerSp = sc.BuildServiceProvider();
            Assert.Equal(expected, providerSp.GetRequiredService<IMessageBroker>().ProviderName);
        }
    }

    private sealed record LoginTokenDto(string Token, DateTime ExpiresAtUtc);

    private sealed class WorkspaceSqliteWebAppFactory : WebApplicationFactory<Program>
    {
        private readonly string _dbPath = Path.Combine(
            Directory.GetCurrentDirectory(), $"rogadmin-e2e-{Guid.NewGuid():N}.db");

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("Database:Provider", "Sqlite");
            builder.UseSetting("ConnectionStrings:Sqlite", $"Data Source={_dbPath};Cache=Shared;Mode=ReadWriteCreate;Pooling=True;");
            builder.UseSetting("DATABASE_URL", "");
            builder.UseSetting("Jwt:Key", "test-only-super-secret-jwt-key-32-chars-minimum!");
        }

        protected override void Dispose(bool disposing)
        {
            base.Dispose(disposing);
            SqliteConnection.ClearAllPools();
            DeleteSqliteFiles(_dbPath);
        }
    }

    private static void DeleteSqliteFiles(string dbPath)
    {
        foreach (var suffix in new[] { "", "-wal", "-shm" })
        {
            try
            {
                if (File.Exists(dbPath + suffix)) File.Delete(dbPath + suffix);
            }
            catch { /* best effort */ }
        }
    }
}
