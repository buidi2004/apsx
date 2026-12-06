using System.Text;
using Confluent.Kafka;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;
using RogAdmin.Application.Interfaces;
using StackExchange.Redis;

namespace RogAdmin.Infrastructure.Messaging;

/// <summary>
/// Consumer nền lắng nghe sự kiện từ Broker đang kích hoạt (InMemory / Redis / RabbitMQ / Kafka)
/// để ghi nhận metrics và tự động làm mới cache RAG khi sản phẩm thay đổi.
/// </summary>
public sealed class BrokerConsumerHostedService(
    IMessageBroker broker,
    BrokerTelemetry telemetry,
    IMemoryCache memoryCache,
    IConfiguration configuration,
    ILogger<BrokerConsumerHostedService> logger) : BackgroundService
{
    private const string RagSnapshotCacheKey = "rog_chat_rag_catalog_snapshot_v1";

    private static readonly string[] AllTopics =
    [
        BrokerTopics.OrdersCreated,
        BrokerTopics.OrdersStatusChanged,
        BrokerTopics.ProductsUpdated,
        BrokerTopics.ChatAsked,
        BrokerTopics.SystemPing
    ];

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var tasks = new List<Task>
        {
            ConsumeLocalChannelAsync(stoppingToken)
        };

        if (broker is RedisMessageBroker redisBroker)
        {
            tasks.Add(ConsumeRedisAsync(redisBroker, stoppingToken));
        }
        else if (broker is RabbitMqMessageBroker rabbitBroker)
        {
            tasks.Add(ConsumeRabbitMqAsync(rabbitBroker, stoppingToken));
        }
        else if (broker is KafkaMessageBroker)
        {
            tasks.Add(Task.Run(() => ConsumeKafkaAsync(stoppingToken), stoppingToken));
        }

        await Task.WhenAll(tasks);
    }

    private async Task ConsumeLocalChannelAsync(CancellationToken ct)
    {
        await foreach (var msg in telemetry.LocalChannel.Reader.ReadAllAsync(ct))
        {
            HandleConsumedEvent(msg.Topic, msg.Key);
        }
    }

    private async Task ConsumeRedisAsync(RedisMessageBroker redisBroker, CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var mux = await redisBroker.TryGetConnectionAsync(ct);
                if (mux is null)
                {
                    await Task.Delay(TimeSpan.FromSeconds(5), ct);
                    continue;
                }

                var sub = mux.GetSubscriber();
                foreach (var topic in AllTopics)
                {
                    var captured = topic;
                    await sub.SubscribeAsync(RedisChannel.Literal(captured), (_, _) =>
                    {
                        HandleConsumedEvent(captured, "redis");
                    });
                }
                await Task.Delay(Timeout.Infinite, ct);
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "[Broker:RedisConsumer] Reconnecting in 5s after warning");
                try { await Task.Delay(TimeSpan.FromSeconds(5), ct); } catch (OperationCanceledException) { break; }
            }
        }
    }

    private async Task ConsumeRabbitMqAsync(RabbitMqMessageBroker rabbitBroker, CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                var conn = await rabbitBroker.TryGetConnectionAsync(ct);
                if (conn is not { IsOpen: true })
                {
                    await Task.Delay(TimeSpan.FromSeconds(5), ct);
                    continue;
                }

                await using var channel = await conn.CreateChannelAsync(cancellationToken: ct);
                await channel.ExchangeDeclareAsync(RabbitMqMessageBroker.ExchangeName, ExchangeType.Topic, durable: true, autoDelete: false, cancellationToken: ct);
                await channel.QueueDeclareAsync("rogadmin.events.worker", durable: true, exclusive: false, autoDelete: false, cancellationToken: ct);
                await channel.QueueBindAsync("rogadmin.events.worker", RabbitMqMessageBroker.ExchangeName, "rogadmin.#", cancellationToken: ct);
                await channel.QueueBindAsync("rogadmin.events.worker", RabbitMqMessageBroker.ExchangeName, "system.#", cancellationToken: ct);

                var consumer = new AsyncEventingBasicConsumer(channel);
                consumer.ReceivedAsync += async (_, ea) =>
                {
                    HandleConsumedEvent(ea.RoutingKey, ea.BasicProperties.MessageId ?? "amqp");
                    await channel.BasicAckAsync(ea.DeliveryTag, multiple: false, cancellationToken: ct);
                };
                await channel.BasicConsumeAsync("rogadmin.events.worker", autoAck: false, consumer: consumer, cancellationToken: ct);

                while (!ct.IsCancellationRequested && conn.IsOpen && channel.IsOpen)
                {
                    await Task.Delay(TimeSpan.FromSeconds(5), ct);
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "[Broker:RabbitMqConsumer] Reconnecting in 5s after warning");
                try { await Task.Delay(TimeSpan.FromSeconds(5), ct); } catch (OperationCanceledException) { break; }
            }
        }
    }

    private void ConsumeKafkaAsync(CancellationToken ct)
    {
        var bootstrap = (configuration["MessageBroker:Kafka:BootstrapServers"]
            ?? configuration["KAFKA_BOOTSTRAP_SERVERS"]
            ?? "").Trim();
        if (string.IsNullOrWhiteSpace(bootstrap)) return;

        try
        {
            var baseCfg = KafkaMessageBroker.BuildBaseConfig(configuration, bootstrap);
            var consumerCfg = new ConsumerConfig(baseCfg)
            {
                GroupId = "rogadmin-worker-group",
                AutoOffsetReset = AutoOffsetReset.Latest,
                EnableAutoCommit = true
            };

            using var consumer = new ConsumerBuilder<string, string>(consumerCfg).Build();
            consumer.Subscribe(AllTopics);
            while (!ct.IsCancellationRequested)
            {
                try
                {
                    var result = consumer.Consume(ct);
                    if (result?.Message is not null)
                    {
                        HandleConsumedEvent(result.Topic, result.Message.Key ?? "kafka");
                    }
                }
                catch (ConsumeException ex)
                {
                    logger.LogDebug("[Broker:KafkaConsumer] {Reason}", ex.Error.Reason);
                    ct.WaitHandle.WaitOne(2000);
                }
            }
        }
        catch (OperationCanceledException) { }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "[Broker:KafkaConsumer] Stopped with warning");
        }
    }

    private void HandleConsumedEvent(string topic, string key)
    {
        telemetry.RecordConsumed();
        if (topic.Equals(BrokerTopics.ProductsUpdated, StringComparison.OrdinalIgnoreCase))
        {
            memoryCache.Remove(RagSnapshotCacheKey);
            logger.LogInformation("[Broker] Evicted AI SENDINO RAG cache due to {Topic} ({Key})", topic, key);
        }
    }
}
