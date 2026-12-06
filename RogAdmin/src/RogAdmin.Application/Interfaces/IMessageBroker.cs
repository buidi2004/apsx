using RogAdmin.Application.Dtos.System;

namespace RogAdmin.Application.Interfaces;

public static class BrokerTopics
{
    public const string OrdersCreated = "rogadmin.orders.created";
    public const string OrdersStatusChanged = "rogadmin.orders.status-changed";
    public const string ProductsUpdated = "rogadmin.products.updated";
    public const string ChatAsked = "rogadmin.chat.asked";
    public const string SystemPing = "rogadmin.system.ping";
}

/// <summary>Abstraction thống nhất cho Message Broker (InMemory / Redis / RabbitMQ / Kafka).</summary>
public interface IMessageBroker
{
    string ProviderName { get; }
    Task PublishAsync<T>(string topic, string key, T payload, CancellationToken ct = default);
    Task<BrokerStatusDto> GetStatusAsync(CancellationToken ct = default);
}
