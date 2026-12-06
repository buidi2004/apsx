# ============================================
# Stage 1: Build & Publish RogAdmin (.NET 9)
# Build context: repository root (.)
# ============================================
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Copy csproj/sln first to leverage Docker layer cache
COPY RogAdmin/RogAdmin.sln RogAdmin/
COPY RogAdmin/src/RogAdmin.Domain/RogAdmin.Domain.csproj RogAdmin/src/RogAdmin.Domain/
COPY RogAdmin/src/RogAdmin.Application/RogAdmin.Application.csproj RogAdmin/src/RogAdmin.Application/
COPY RogAdmin/src/RogAdmin.Infrastructure/RogAdmin.Infrastructure.csproj RogAdmin/src/RogAdmin.Infrastructure/
COPY RogAdmin/src/RogAdmin.Api/RogAdmin.Api.csproj RogAdmin/src/RogAdmin.Api/

RUN dotnet restore RogAdmin/src/RogAdmin.Api/RogAdmin.Api.csproj

# Copy backend source & static site assets (referenced by wwwroot/sites symlink)
COPY RogAdmin/src/ RogAdmin/src/
COPY frontend/public/sites/ frontend/public/sites/

# Remove broken symlink if frontend/public/sites was omitted, otherwise publish dereferences it cleanly
RUN if [ -L RogAdmin/src/RogAdmin.Api/wwwroot/sites ] && [ ! -e RogAdmin/src/RogAdmin.Api/wwwroot/sites ]; then \
      rm -f RogAdmin/src/RogAdmin.Api/wwwroot/sites; \
    fi \
    && dotnet publish RogAdmin/src/RogAdmin.Api/RogAdmin.Api.csproj \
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
COPY RogAdmin/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
    && mkdir -p /app/data /app/wwwroot/uploads

ENV ASPNETCORE_ENVIRONMENT="Production" \
    Database__Provider="Sqlite" \
    ConnectionStrings__Sqlite="Data Source=/app/data/rogadmin.db;Cache=Shared;Mode=ReadWriteCreate;Pooling=True;" \
    DOTNET_RUNNING_IN_CONTAINER="true"

EXPOSE 8080

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
