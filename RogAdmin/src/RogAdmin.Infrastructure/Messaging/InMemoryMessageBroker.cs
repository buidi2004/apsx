using Microsoft.Extensions.Logging;
using RogAdmin.Application.Dtos.System;
using RogAdmin.Application.Interfaces;

namespace RogAdmin.Infrastructure.Messaging;

/// <summary>
/// Message Broker nội bộ (Channel async) dùng mặc định khi không cấu hình Redis/RabbitMQ/Kafka.
/// </summary>
public sealed class InMemoryMessageBroker(
    BrokerTelemetry telemetry,
    ILogger<InMemoryMessageBroker> logger) : IMessageBroker
{
    public string ProviderName => "InMemory";

    public async Task PublishAsync<T>(string topic, string key, T payload, CancellationToken ct = default)
    {
        var (json, log) = BrokerTelemetry.BuildEnvelope(ProviderName, topic, key, payload);
        await telemetry.LocalChannel.Writer.WriteAsync(new InternalBrokerMessage(topic, key, json, log), ct);
        telemetry.RecordPublished(log);
        logger.LogDebug("[Broker:InMemory] Published {Topic} ({Key})", topic, key);
    }

    public Task<BrokerStatusDto> GetStatusAsync(CancellationToken ct = default)
    {
        return Task.FromResult(new BrokerStatusDto(
            ProviderName,
            IsExternalBroker: false,
            Connected: true,
            telemetry.PublishedCount,
            telemetry.ConsumedCount,
            telemetry.LastError,
            ["InMemory", "Redis", "RabbitMQ", "Kafka"],
            telemetry.GetRecent()));
    }
}
