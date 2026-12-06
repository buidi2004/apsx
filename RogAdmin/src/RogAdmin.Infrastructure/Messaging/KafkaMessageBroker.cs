using Confluent.Kafka;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using RogAdmin.Application.Dtos.System;
using RogAdmin.Application.Interfaces;

namespace RogAdmin.Infrastructure.Messaging;

/// <summary>
/// Apache Kafka Broker hỗ trợ cả local PLAINTEXT và cloud SASL_SSL (Upstash / Confluent Cloud).
/// </summary>
public sealed class KafkaMessageBroker : IMessageBroker, IDisposable
{
    private readonly IProducer<string, string>? _producer;
    private readonly string _bootstrapServers;
    private readonly BrokerTelemetry _telemetry;
    private readonly ILogger<KafkaMessageBroker> _logger;

    public string ProviderName => "Kafka";

    public KafkaMessageBroker(
        IConfiguration configuration,
        BrokerTelemetry telemetry,
        ILogger<KafkaMessageBroker> logger)
    {
        _telemetry = telemetry;
        _logger = logger;
        _bootstrapServers = (configuration["MessageBroker:Kafka:BootstrapServers"]
            ?? configuration["KAFKA_BOOTSTRAP_SERVERS"]
            ?? "").Trim();

        if (!string.IsNullOrWhiteSpace(_bootstrapServers))
        {
            try
            {
                var config = BuildBaseConfig(configuration, _bootstrapServers);
                var pCfg = new ProducerConfig(config)
                {
                    Acks = Acks.Leader,
                    MessageTimeoutMs = 2500,
                    SocketTimeoutMs = 2500
                };
                _producer = new ProducerBuilder<string, string>(pCfg).Build();
            }
            catch (Exception ex)
            {
                _telemetry.RecordError($"Kafka init failed: {ex.Message}");
                _logger.LogWarning(ex, "[Broker:Kafka] Producer init failed");
            }
        }
    }

    public static ClientConfig BuildBaseConfig(IConfiguration configuration, string bootstrapServers)
    {
        var cfg = new ClientConfig { BootstrapServers = bootstrapServers };
        var saslUser = configuration["MessageBroker:Kafka:SaslUsername"] ?? configuration["KAFKA_SASL_USERNAME"];
        var saslPass = configuration["MessageBroker:Kafka:SaslPassword"] ?? configuration["KAFKA_SASL_PASSWORD"];
        if (!string.IsNullOrWhiteSpace(saslUser) && !string.IsNullOrWhiteSpace(saslPass))
        {
            cfg.SecurityProtocol = SecurityProtocol.SaslSsl;
            cfg.SaslMechanism = SaslMechanism.ScramSha256;
            cfg.SaslUsername = saslUser;
            cfg.SaslPassword = saslPass;
        }
        return cfg;
    }

    public async Task PublishAsync<T>(string topic, string key, T payload, CancellationToken ct = default)
    {
        var (json, log) = BrokerTelemetry.BuildEnvelope(ProviderName, topic, key, payload);
        try
        {
            if (_producer is not null)
            {
                await _producer.ProduceAsync(topic, new Message<string, string> { Key = key, Value = json }, ct);
                _telemetry.RecordPublished(log);
                return;
            }
        }
        catch (Exception ex)
        {
            _telemetry.RecordError($"Kafka publish failed: {ex.Message}");
            _logger.LogWarning(ex, "[Broker:Kafka] Failed publishing {Topic}; falling back to local channel.", topic);
        }

        await _telemetry.LocalChannel.Writer.WriteAsync(new InternalBrokerMessage(topic, key, json, log with { Delivered = false }), ct);
        _telemetry.RecordPublished(log with { Delivered = false });
    }

    public Task<BrokerStatusDto> GetStatusAsync(CancellationToken ct = default)
    {
        return Task.FromResult(new BrokerStatusDto(
            ProviderName,
            IsExternalBroker: true,
            Connected: _producer is not null && string.IsNullOrEmpty(_telemetry.LastError),
            _telemetry.PublishedCount,
            _telemetry.ConsumedCount,
            _telemetry.LastError,
            ["InMemory", "Redis", "RabbitMQ", "Kafka"],
            _telemetry.GetRecent()));
    }

    public void Dispose()
    {
        _producer?.Flush(TimeSpan.FromSeconds(2));
        _producer?.Dispose();
    }
}
