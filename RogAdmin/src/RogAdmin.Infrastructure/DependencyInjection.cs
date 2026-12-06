using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using RogAdmin.Application.Interfaces;
using RogAdmin.Application.Options;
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

        return services;
    }
}
