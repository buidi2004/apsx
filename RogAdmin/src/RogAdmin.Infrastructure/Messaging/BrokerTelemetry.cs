using System.Collections.Concurrent;
using System.Text.Json;
using System.Threading.Channels;
using RogAdmin.Application.Dtos.System;

namespace RogAdmin.Infrastructure.Messaging;

public sealed record BrokerEnvelope(
    string EventId,
    string Topic,
    string Key,
    DateTime OccurredAtUtc,
    string Source,
    JsonElement Payload);

public sealed record InternalBrokerMessage(string Topic, string Key, string JsonPayload, BrokerEventLogDto LogItem);

/// <summary>
/// Theo dõi trạng thái Publish/Consume theo thời gian thực và lưu ring-buffer 40 sự kiện gần nhất.
/// </summary>
public sealed class BrokerTelemetry
{
    private long _published;
    private long _consumed;
    private volatile string? _lastError;
    private readonly ConcurrentQueue<BrokerEventLogDto> _recent = new();

    public Channel<InternalBrokerMessage> LocalChannel { get; } =
        Channel.CreateBounded<InternalBrokerMessage>(new BoundedChannelOptions(500)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = false,
            SingleWriter = false
        });

    public long PublishedCount => Interlocked.Read(ref _published);
    public long ConsumedCount => Interlocked.Read(ref _consumed);
    public string? LastError => _lastError;

    public void RecordPublished(BrokerEventLogDto item)
    {
        Interlocked.Increment(ref _published);
        _lastError = null;
        _recent.Enqueue(item);
        while (_recent.Count > 40 && _recent.TryDequeue(out _)) { }
    }

    public void RecordConsumed() => Interlocked.Increment(ref _consumed);

    public void RecordError(string error) => _lastError = error;

    public List<BrokerEventLogDto> GetRecent() =>
        _recent.Reverse().ToList();

    public static (string Json, BrokerEventLogDto LogItem) BuildEnvelope<T>(string provider, string topic, string key, T payload)
    {
        var eventId = Guid.NewGuid().ToString("N")[..12];
        var now = DateTime.UtcNow;
        var envelope = new
        {
            eventId,
            topic,
            key,
            occurredAtUtc = now,
            source = "RogAdmin.Api",
            payload
        };

        var json = JsonSerializer.Serialize(envelope, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        var payloadJson = JsonSerializer.Serialize(payload, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });
        var preview = payloadJson.Length > 180 ? payloadJson[..177] + "..." : payloadJson;

        var log = new BrokerEventLogDto(eventId, topic, key, provider, now, true, preview);
        return (json, log);
    }
}
