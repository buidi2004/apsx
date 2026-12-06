using RogAdmin.Application.Dtos.Public;

namespace RogAdmin.Application.Interfaces;

public interface IChatRagService
{
    Task<RagChatResponse> AskAsync(RagChatRequest request, CancellationToken ct = default);
}
