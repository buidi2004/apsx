using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using RogAdmin.Application.Interfaces;
using RogAdmin.Application.Options;
using RogAdmin.Infrastructure.Messaging;
using RogAdmin.Infrastructure.Persistence;
using RogAdmin.Infrastructure.Repositories;
using RogAdmin.Infrastructure.Security;
using RogAdmin.Infrastructure.Services;

namespace RogAdmin.Infrastructure;

public static class DependencyInjection
{
    /// <summary>
    /// Đăng ký hạ tầng: DbContext (chọn provider SqlServer | Sqlite theo "Database:Provider"),
    /// repository, unit-of-work, security.
    /// </summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));

        var resolvedDb = DatabaseConfigResolver.Resolve(configuration);

        services.AddDbContext<RogAdminDbContext>(options =>
        {
            switch (resolvedDb.Provider)
            {
                case DatabaseProviderKind.PostgreSql:
                    options.UseNpgsql(resolvedDb.ConnectionString);
                    break;
                case DatabaseProviderKind.Sqlite:
                    options.UseSqlite(resolvedDb.ConnectionString);
                    options.AddInterceptors(new SqlitePragmaInterceptor());
                    break;
                default:
                    options.UseSqlServer(resolvedDb.ConnectionString);
                    break;
            }
        });

        services.AddScoped(typeof(IRepository<>), typeof(Repository<>));
        services.AddScoped<IReviewRepository, ReviewRepository>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IPasswordHasher, Pbkdf2PasswordHasher>();
        services.AddScoped<IJwtTokenGenerator, JwtTokenGenerator>();
        services.AddScoped<IChatRagService, ChatRagService>();

        // Hybrid CQRS: Dapper read-model (fast SQL aggregation) + EF Core write-model
        services.AddSingleton<IDbConnectionFactory, DbConnectionFactory>();
        services.AddScoped<DapperDashboardService>();
        services.AddScoped<IDashboardService>(sp => sp.GetRequiredService<DapperDashboardService>());
        services.AddScoped<IDapperReadService>(sp => sp.GetRequiredService<DapperDashboardService>());

        // Multi-Broker Event Bus (Kafka | RabbitMQ | Redis | InMemory fallback)
        services.AddSingleton<BrokerTelemetry>();
        var brokerProvider = ResolveBrokerProvider(configuration);
        switch (brokerProvider)
        {
            case "kafka":
                services.AddSingleton<IMessageBroker, KafkaMessageBroker>();
                break;
            case "rabbitmq":
                services.AddSingleton<IMessageBroker, RabbitMqMessageBroker>();
                break;
            case "redis":
                services.AddSingleton<IMessageBroker, RedisMessageBroker>();
                break;
            default:
                services.AddSingleton<IMessageBroker, InMemoryMessageBroker>();
                break;
        }
        services.AddHostedService<BrokerConsumerHostedService>();

        return services;
    }

    private static string ResolveBrokerProvider(IConfiguration configuration)
    {
        var explicitProvider = (configuration["MessageBroker:Provider"]
            ?? configuration["MESSAGE_BROKER_PROVIDER"]
            ?? "").Trim().ToLowerInvariant();

        if (explicitProvider is "kafka" or "rabbitmq" or "redis" or "inmemory")
        {
            return explicitProvider;
        }

        if (!string.IsNullOrWhiteSpace(configuration["MessageBroker:Kafka:BootstrapServers"])
            || !string.IsNullOrWhiteSpace(configuration["KAFKA_BOOTSTRAP_SERVERS"]))
        {
            return "kafka";
        }

        if (!string.IsNullOrWhiteSpace(configuration["MessageBroker:RabbitMQ:Uri"])
            || !string.IsNullOrWhiteSpace(configuration["RABBITMQ_URL"])
            || !string.IsNullOrWhiteSpace(configuration["CLOUDAMQP_URL"]))
        {
            return "rabbitmq";
        }

        if (!string.IsNullOrWhiteSpace(configuration["MessageBroker:Redis:ConnectionString"])
            || !string.IsNullOrWhiteSpace(configuration["REDIS_URL"])
            || !string.IsNullOrWhiteSpace(configuration["UPSTASH_REDIS_URL"]))
        {
            return "redis";
        }

        return "inmemory";
    }
}
