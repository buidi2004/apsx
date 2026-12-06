namespace RogAdmin.Application.Dtos.System;

public sealed record BrokerEventLogDto(
    string EventId,
    string Topic,
    string Key,
    string Provider,
    DateTime OccurredAtUtc,
    bool Delivered,
    string PayloadPreview);

public sealed record BrokerStatusDto(
    string ActiveProvider,
    bool IsExternalBroker,
    bool Connected,
    long PublishedCount,
    long ConsumedCount,
    string? LastError,
    List<string> SupportedBrokers,
    List<BrokerEventLogDto> RecentEvents);

public sealed record DapperMetricsDto(
    string Engine,
    string DatabaseProvider,
    long QueryDurationMs,
    int ActiveProductsCount,
    int SpecsCount,
    int OrdersCount,
    long TotalRevenueVnd);

public sealed record SystemArchitectureDto(
    string WriteOrm,
    string ReadOrm,
    DapperMetricsDto Dapper,
    BrokerStatusDto Broker);
