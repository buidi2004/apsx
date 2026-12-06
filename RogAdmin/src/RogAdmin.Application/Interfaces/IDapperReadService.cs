using RogAdmin.Application.Dtos.System;

namespace RogAdmin.Application.Interfaces;

public interface IDapperReadService
{
    Task<DapperMetricsDto> GetMetricsAsync(CancellationToken ct = default);
}
