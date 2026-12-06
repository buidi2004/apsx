using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using RogAdmin.Application.Dtos.Public;
using RogAdmin.Application.Interfaces;

namespace RogAdmin.Api.Controllers.Public;

[ApiController]
[Route("api/public/chat")]
public class ChatController(IChatRagService chatRagService) : ControllerBase
{
    /// <summary>
    /// Chatbot AI tư vấn & so sánh cấu hình sản phẩm từ DB thật (Hybrid RAG + Gemini).
    /// POST /api/public/chat
    /// </summary>
    [HttpPost]
    [AllowAnonymous]
    [EnableRateLimiting("chat")]
    public async Task<ActionResult<RagChatResponse>> Ask(
        [FromBody] RagChatRequest request,
        CancellationToken ct = default)
    {
        var response = await chatRagService.AskAsync(request, ct);
        return Ok(response);
    }
}
