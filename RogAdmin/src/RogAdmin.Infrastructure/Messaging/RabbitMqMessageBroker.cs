using System.Text;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;
using RogAdmin.Application.Dtos.System;
using RogAdmin.Application.Interfaces;

namespace RogAdmin.Infrastructure.Messaging;

/// <summary>
/// RabbitMQ Broker sử dụng AMQP 0-9-1 durable topic exchange "rogadmin.events".
/// </summary>
public sealed class RabbitMqMessageBroker : IMessageBroker, IAsyncDisposable, IDisposable
{
    public const string ExchangeName = "rogadmin.events";

    private readonly string _uri;
    private readonly BrokerTelemetry _telemetry;
    private readonly ILogger<RabbitMqMessageBroker> _logger;
    private readonly SemaphoreSlim _connLock = new(1, 1);
    private IConnection? _connection;

    public string ProviderName => "RabbitMQ";

    public RabbitMqMessageBroker(
        IConfiguration configuration,
        BrokerTelemetry telemetry,
        ILogger<RabbitMqMessageBroker> logger)
    {
        _telemetry = telemetry;
        _logger = logger;
        _uri = (configuration["MessageBroker:RabbitMQ:Uri"]
            ?? configuration["RABBITMQ_URL"]
            ?? configuration["CLOUDAMQP_URL"]
            ?? "").Trim();
    }

    public async Task<IConnection?> TryGetConnectionAsync(CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(_uri)) return null;
        if (_connection is { IsOpen: true }) return _connection;
        await _connLock.WaitAsync(ct);
        try
        {
            if (_connection is { IsOpen: true }) return _connection;
            if (_connection is not null)
            {
                await _connection.DisposeAsync();
                _connection = null;
            }
            var factory = new ConnectionFactory
            {
                Uri = new Uri(_uri),
                AutomaticRecoveryEnabled = true,
                RequestedConnectionTimeout = TimeSpan.FromSeconds(3)
            };
            _connection = await factory.CreateConnectionAsync(ct);
            return _connection;
        }
        catch (Exception ex)
        {
            _telemetry.RecordError($"RabbitMQ connect failed: {ex.Message}");
            _logger.LogWarning(ex, "[Broker:RabbitMQ] Connection error");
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
            var conn = await TryGetConnectionAsync(ct);
            if (conn is { IsOpen: true })
            {
                await using var channel = await conn.CreateChannelAsync(cancellationToken: ct);
                await channel.ExchangeDeclareAsync(ExchangeName, ExchangeType.Topic, durable: true, autoDelete: false, cancellationToken: ct);
                var body = Encoding.UTF8.GetBytes(json);
                var props = new BasicProperties
                {
                    Persistent = true,
                    ContentType = "application/json",
                    MessageId = log.EventId
                };
                await channel.BasicPublishAsync(
                    exchange: ExchangeName,
                    routingKey: topic,
                    mandatory: false,
                    basicProperties: props,
                    body: body,
                    cancellationToken: ct);
                _telemetry.RecordPublished(log);
                return;
            }
        }
        catch (Exception ex)
        {
            _telemetry.RecordError($"RabbitMQ publish failed: {ex.Message}");
            _logger.LogWarning(ex, "[Broker:RabbitMQ] Failed publishing {Topic}; falling back to local channel.", topic);
        }

        await _telemetry.LocalChannel.Writer.WriteAsync(new InternalBrokerMessage(topic, key, json, log with { Delivered = false }), ct);
        _telemetry.RecordPublished(log with { Delivered = false });
    }

    public async Task<BrokerStatusDto> GetStatusAsync(CancellationToken ct = default)
    {
        var conn = await TryGetConnectionAsync(ct);
        return new BrokerStatusDto(
            ProviderName,
            IsExternalBroker: true,
            Connected: conn is { IsOpen: true },
            _telemetry.PublishedCount,
            _telemetry.ConsumedCount,
            _telemetry.LastError,
            ["InMemory", "Redis", "RabbitMQ", "Kafka"],
            _telemetry.GetRecent());
    }

    public async ValueTask DisposeAsync()
    {
        if (_connection is not null)
        {
            await _connection.DisposeAsync();
        }
        _connLock.Dispose();
    }

    public void Dispose()
    {
        _connection?.Dispose();
        _connLock.Dispose();
    }
}
