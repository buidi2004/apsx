using RogAdmin.Application.Dtos.Public;

namespace RogAdmin.Application.Interfaces;

public interface IChatRagService
{
    Task<RagChatResponse> AskAsync(RagChatRequest request, CancellationToken ct = default);
    Task<RagChatResponse> StreamAskAsync(RagChatRequest request, Func<string, Task> onChunk, CancellationToken ct = default);
}
