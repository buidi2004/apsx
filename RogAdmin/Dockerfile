# ============================================
# Stage 1: Build & Publish RogAdmin (.NET 9)
# Build context: RogAdmin/
# ============================================
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

COPY RogAdmin.sln ./
COPY src/RogAdmin.Domain/RogAdmin.Domain.csproj src/RogAdmin.Domain/
COPY src/RogAdmin.Application/RogAdmin.Application.csproj src/RogAdmin.Application/
COPY src/RogAdmin.Infrastructure/RogAdmin.Infrastructure.csproj src/RogAdmin.Infrastructure/
COPY src/RogAdmin.Api/RogAdmin.Api.csproj src/RogAdmin.Api/

RUN dotnet restore src/RogAdmin.Api/RogAdmin.Api.csproj

COPY src/ src/

# Inside RogAdmin-only context, wwwroot/sites points outside context; remove dangling symlink before publish
RUN if [ -L src/RogAdmin.Api/wwwroot/sites ] && [ ! -e src/RogAdmin.Api/wwwroot/sites ]; then \
      rm -f src/RogAdmin.Api/wwwroot/sites; \
    fi \
    && dotnet publish src/RogAdmin.Api/RogAdmin.Api.csproj \
      -c Release \
      -o /app/publish \
      --no-restore \
      /p:UseAppHost=false

# ============================================
# Stage 2: Runtime image (Render / Docker)
# ============================================
FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish ./
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
    && mkdir -p /app/data /app/wwwroot/uploads

ENV ASPNETCORE_ENVIRONMENT="Production" \
    Database__Provider="Sqlite" \
    ConnectionStrings__Sqlite="Data Source=/app/data/rogadmin.db;Cache=Shared;Mode=ReadWriteCreate;Pooling=True;" \
    DOTNET_RUNNING_IN_CONTAINER="true"

EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
