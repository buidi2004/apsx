using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RogAdmin.Application.Dtos.System;
using RogAdmin.Application.Interfaces;
using RogAdmin.Infrastructure.Persistence;

namespace RogAdmin.Api.Controllers.Admin;

public record BrokerTestRequest(string? Topic, string? Message);

[ApiController]
[Route("api/admin/system")]
[Authorize(Roles = "Admin,Editor")]
public class SystemArchitectureController(
    RogAdminDbContext dbContext,
    IDapperReadService dapperReadService,
    IMessageBroker messageBroker) : ControllerBase
{
    /// <summary>
    /// Kiểm tra kiến trúc EF Core (Write/ORM) + Dapper (Fast Read SQL) + Message Broker (Kafka / RabbitMQ / Redis / InMemory).
    /// </summary>
    [HttpGet("architecture")]
    public async Task<ActionResult<SystemArchitectureDto>> GetArchitecture(CancellationToken ct = default)
    {
        var dapperTask = dapperReadService.GetMetricsAsync(ct);
        var brokerTask = messageBroker.GetStatusAsync(ct);
        await Task.WhenAll(dapperTask, brokerTask);

        var canConnect = await dbContext.Database.CanConnectAsync(ct);
        var efProvider = dbContext.Database.ProviderName ?? "Unknown";

        return Ok(new SystemArchitectureDto(
            WriteOrm: $"EF Core 9 ({efProvider}, connected={canConnect})",
            ReadOrm: "Dapper 2.1 (Single-Query SQL Read Model)",
            Dapper: await dapperTask,
            Broker: await brokerTask));
    }

    /// <summary>
    /// Gửi sự kiện thử nghiệm qua Message Broker đang kích hoạt để xác nhận publish/consume real-time.
    /// </summary>
    [HttpPost("broker-test")]
    public async Task<ActionResult<object>> PublishTestEvent(
        [FromBody] BrokerTestRequest? request,
        CancellationToken ct = default)
    {
        var topic = string.IsNullOrWhiteSpace(request?.Topic) ? BrokerTopics.SystemPing : request.Topic.Trim();
        var message = string.IsNullOrWhiteSpace(request?.Message) ? "SENDINO broker health-check ping" : request.Message.Trim();
        var actor = User.Identity?.Name ?? "Admin";

        await messageBroker.PublishAsync(
            topic,
            actor,
            new { Message = message, Actor = actor, TimestampUtc = DateTime.UtcNow },
            ct);

        // Chờ nhẹ để consumer hosted service kịp xử lý event trong local channel
        await Task.Delay(50, ct);
        var status = await messageBroker.GetStatusAsync(ct);

        return Ok(new
        {
            published = true,
            topic,
            provider = messageBroker.ProviderName,
            status
        });
    }
}
