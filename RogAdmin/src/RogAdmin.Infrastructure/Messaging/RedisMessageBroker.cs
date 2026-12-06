using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using RogAdmin.Application.Dtos.System;
using RogAdmin.Application.Interfaces;
using StackExchange.Redis;

namespace RogAdmin.Infrastructure.Messaging;

/// <summary>
/// Redis Broker hỗ trợ cả Pub/Sub và Redis Streams (tương thích Upstash rediss:// và Redis local).
/// </summary>
public sealed class RedisMessageBroker : IMessageBroker, IAsyncDisposable, IDisposable
{
    private readonly string _connectionString;
    private readonly BrokerTelemetry _telemetry;
    private readonly ILogger<RedisMessageBroker> _logger;
    private readonly SemaphoreSlim _connLock = new(1, 1);
    private IConnectionMultiplexer? _mux;

    public string ProviderName => "Redis";

    public RedisMessageBroker(
        IConfiguration configuration,
        BrokerTelemetry telemetry,
        ILogger<RedisMessageBroker> logger)
    {
        _telemetry = telemetry;
        _logger = logger;
        _connectionString = ResolveRedisConnectionString(configuration);
    }

    public static string ResolveRedisConnectionString(IConfiguration cfg)
    {
        var raw = (cfg["MessageBroker:Redis:ConnectionString"]
            ?? cfg["REDIS_URL"]
            ?? cfg["UPSTASH_REDIS_URL"]
            ?? "").Trim();
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;

        if (raw.StartsWith("redis://", StringComparison.OrdinalIgnoreCase)
            || raw.StartsWith("rediss://", StringComparison.OrdinalIgnoreCase))
        {
            var uri = new Uri(raw);
            var ssl = uri.Scheme.Equals("rediss", StringComparison.OrdinalIgnoreCase);
            var port = uri.Port > 0 ? uri.Port : (ssl ? 6380 : 6379);
            var opts = new ConfigurationOptions
            {
                EndPoints = { { uri.Host, port } },
                Ssl = ssl,
                AbortOnConnectFail = false
            };
            if (!string.IsNullOrEmpty(uri.UserInfo))
            {
                var parts = uri.UserInfo.Split(':', 2);
                if (parts.Length == 2)
                {
                    if (!string.IsNullOrEmpty(parts[0]) && parts[0] != "default")
                        opts.User = Uri.UnescapeDataString(parts[0]);
                    opts.Password = Uri.UnescapeDataString(parts[1]);
                }
                else
                {
                    opts.Password = Uri.UnescapeDataString(parts[0]);
                }
            }
            return opts.ToString();
        }

        return raw;
    }

    public async Task<IConnectionMultiplexer?> TryGetConnectionAsync(CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_connectionString)) return null;
        if (_mux is not null) return _mux;
        await _connLock.WaitAsync(ct);
        try
        {
            if (_mux is not null) return _mux;
            var opts = ConfigurationOptions.Parse(_connectionString);
            opts.AbortOnConnectFail = false;
            opts.ConnectTimeout = 3000;
            _mux = await ConnectionMultiplexer.ConnectAsync(opts);
            return _mux;
        }
        catch (Exception ex)
        {
            _telemetry.RecordError($"Redis connect failed: {ex.Message}");
            _logger.LogWarning(ex, "[Broker:Redis] Connection error");
            return null;
        }
        finally
        {
            _connLock.Release();
        }
    }

    public async Task PublishAsync<T>(string topic, string key, T payload, CancellationToken ct = default)
    {
        var (json, log) = BrokerTelemetry.BuildEnvelope(ProviderName, topic, key, payload);
        try
        {
            var mux = await TryGetConnectionAsync(ct);
            if (mux is { IsConnected: true })
            {
                var db = mux.GetDatabase();
                await db.StreamAddAsync(
                    $"stream:{topic}",
                    [new NameValueEntry("key", key), new NameValueEntry("event", json)],
                    maxLength: 1000,
                    useApproximateMaxLength: true);
                await mux.GetSubscriber().PublishAsync(RedisChannel.Literal(topic), json);
                _telemetry.RecordPublished(log);
                return;
            }
        }
        catch (Exception ex)
        {
            _telemetry.RecordError($"Redis publish failed: {ex.Message}");
            _logger.LogWarning(ex, "[Broker:Redis] Failed publishing {Topic}; falling back to local channel.", topic);
        }

        await _telemetry.LocalChannel.Writer.WriteAsync(new InternalBrokerMessage(topic, key, json, log with { Delivered = false }), ct);
        _telemetry.RecordPublished(log with { Delivered = false });
    }

    public async Task<BrokerStatusDto> GetStatusAsync(CancellationToken ct = default)
    {
        var mux = await TryGetConnectionAsync(ct);
        var connected = mux is { IsConnected: true };
        return new BrokerStatusDto(
            ProviderName,
            IsExternalBroker: true,
            Connected: connected,
            _telemetry.PublishedCount,
            _telemetry.ConsumedCount,
            _telemetry.LastError,
            ["InMemory", "Redis", "RabbitMQ", "Kafka"],
            _telemetry.GetRecent());
    }

    public async ValueTask DisposeAsync()
    {
        if (_mux is not null)
        {
            await _mux.DisposeAsync();
        }
        _connLock.Dispose();
    }

    public void Dispose()
    {
        _mux?.Dispose();
        _connLock.Dispose();
    }
}
